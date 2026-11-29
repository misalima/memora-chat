import { ConfigService } from '@nestjs/config';

const PLACEHOLDER_KEYS = new Set(['', 'seu_token_do_github']);

export interface InferenceConfig {
  baseUrl: string;
  apiKey: string;
  enabled: boolean;
}

/** OpenAI-compatible chat. Embeddings use Gemini in EmbeddingService. */
export function inferenceConfig(config: ConfigService): InferenceConfig {
  const apiKey = (config.get<string>('LLM_API_KEY') ?? '').trim();
  const baseUrl = (
    config.get<string>('LLM_BASE_URL') ?? 'https://api.groq.com/openai/v1'
  ).replace(/\/$/, '');
  return { baseUrl, apiKey, enabled: !PLACEHOLDER_KEYS.has(apiKey) };
}

export async function inferencePost<T>(
  cfg: InferenceConfig,
  path: string,
  body: unknown,
  timeoutMs: number,
): Promise<T> {
  let response: Response;
  try {
    response = await fetch(`${cfg.baseUrl}${path}`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${cfg.apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(timeoutMs),
    });
  } catch (error) {
    if (
      error instanceof Error &&
      (error.name === 'TimeoutError' || error.name === 'AbortError')
    ) {
      throw new Error('TIMEOUT');
    }
    throw error;
  }

  if (!response.ok) {
    throw new Error(`Inference ${response.status}: ${await response.text()}`);
  }

  return (await response.json()) as T;
}

/** Pulls assistant text from one OpenAI-compatible SSE `data:` payload. */
export function deltaFromSseData(data: string): string | null {
  const trimmed = data.trim();
  if (!trimmed || trimmed === '[DONE]') return null;
  try {
    const parsed = JSON.parse(trimmed) as {
      choices?: { delta?: { content?: string } }[];
    };
    return parsed.choices?.[0]?.delta?.content ?? null;
  } catch {
    return null;
  }
}

/** Streams chat completion deltas (`stream: true`). */
export async function* inferenceStream(
  cfg: InferenceConfig,
  body: Record<string, unknown>,
  timeoutMs: number,
): AsyncGenerator<string> {
  let response: Response;
  try {
    response = await fetch(`${cfg.baseUrl}/chat/completions`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${cfg.apiKey}`,
        'Content-Type': 'application/json',
        Accept: 'text/event-stream',
      },
      body: JSON.stringify({ ...body, stream: true }),
      signal: AbortSignal.timeout(timeoutMs),
    });
  } catch (error) {
    if (
      error instanceof Error &&
      (error.name === 'TimeoutError' || error.name === 'AbortError')
    ) {
      throw new Error('TIMEOUT');
    }
    throw error;
  }

  if (!response.ok) {
    throw new Error(`Inference ${response.status}: ${await response.text()}`);
  }
  if (!response.body) {
    throw new Error('Inference stream has no body');
  }

  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;

    buffer += decoder.decode(value, { stream: true });
    const parts = buffer.split('\n');
    buffer = parts.pop() ?? '';

    for (const line of parts) {
      const trimmed = line.trimEnd();
      if (!trimmed.startsWith('data:')) continue;
      const delta = deltaFromSseData(trimmed.slice(5));
      if (delta) yield delta;
    }
  }

  const tail = buffer.trim();
  if (tail.startsWith('data:')) {
    const delta = deltaFromSseData(tail.slice(5));
    if (delta) yield delta;
  }
}
