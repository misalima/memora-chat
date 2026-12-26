import { Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

const logger = new Logger('Inference');

export interface InferenceConfig {
  baseUrl: string;
  apiKey: string;
  enabled: boolean;
}

export class InferenceError extends Error {
  constructor(
    readonly status: number,
    readonly body: string,
  ) {
    super(`Inference request failed with status ${status}`);
    this.name = 'InferenceError';
  }
}

export class StreamAbortedError extends Error {
  constructor() {
    super('Stream aborted');
    this.name = 'StreamAbortedError';
  }
}

/** OpenAI-compatible chat. Embeddings use Gemini in EmbeddingService. */
export function inferenceConfig(config: ConfigService): InferenceConfig {
  const apiKey = (config.get<string>('LLM_API_KEY') ?? '').trim();
  const baseUrl = (
    config.get<string>('LLM_BASE_URL') ?? 'https://api.groq.com/openai/v1'
  ).replace(/\/$/, '');
  return { baseUrl, apiKey, enabled: apiKey.length > 0 };
}

function combineSignals(timeoutMs: number, external?: AbortSignal) {
  const controller = new AbortController();
  let timedOut = false;
  const timer = setTimeout(() => {
    timedOut = true;
    controller.abort();
  }, timeoutMs);
  const onExternalAbort = () => controller.abort();
  if (external?.aborted) {
    controller.abort();
  } else {
    external?.addEventListener('abort', onExternalAbort, { once: true });
  }
  return {
    signal: controller.signal,
    timedOut: () => timedOut,
    cleanup: () => {
      clearTimeout(timer);
      external?.removeEventListener('abort', onExternalAbort);
    },
  };
}

function throwIfAborted(
  error: unknown,
  timedOut: boolean,
  external?: AbortSignal,
): never {
  if (timedOut) {
    throw new Error('TIMEOUT');
  }
  if (external?.aborted) {
    throw new StreamAbortedError();
  }
  if (
    error instanceof Error &&
    (error.name === 'TimeoutError' || error.name === 'AbortError')
  ) {
    throw new Error('TIMEOUT');
  }
  throw error;
}

async function readInferenceError(response: Response): Promise<never> {
  const body = await response.text();
  logger.error(
    `Inference request failed with status ${response.status}: ${body}`,
  );
  throw new InferenceError(response.status, body);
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
    await readInferenceError(response);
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
  signal?: AbortSignal,
): AsyncGenerator<string> {
  const combined = combineSignals(timeoutMs, signal);
  let reader: ReadableStreamDefaultReader<Uint8Array> | undefined;

  try {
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
        signal: combined.signal,
      });
    } catch (error) {
      throwIfAborted(error, combined.timedOut(), signal);
    }

    if (!response.ok) {
      await readInferenceError(response);
    }
    if (!response.body) {
      throw new Error('Inference stream has no body');
    }

    reader = response.body.getReader();
    const decoder = new TextDecoder();
    let buffer = '';

    while (true) {
      let chunk: ReadableStreamReadResult<Uint8Array>;
      try {
        chunk = await reader.read();
      } catch (error) {
        throwIfAborted(error, combined.timedOut(), signal);
      }

      const { done, value } = chunk;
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
  } finally {
    if (signal?.aborted || combined.timedOut()) {
      await reader?.cancel().catch(() => undefined);
    }
    combined.cleanup();
  }
}
