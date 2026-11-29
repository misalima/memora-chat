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
