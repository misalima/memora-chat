import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { envNumber } from 'src/common/config/env-number';
import { MemoryContext } from 'src/memory/interfaces';
import {
  InferenceConfig,
  inferenceConfig,
  inferencePost,
  inferenceStream,
  StreamAbortedError,
} from './inference';
import { LlmError, LLM_ERROR_MESSAGES } from './llm-error';
import {
  buildMemoryExtractionUserPrompt,
  buildMessages,
  buildSummaryUserPrompt,
  buildTitleUserPrompt,
  MEMORY_EXTRACTION_SYSTEM_PROMPT,
  SUMMARY_SYSTEM_PROMPT,
  TITLE_SYSTEM_PROMPT,
} from './prompts';

type ChatCompletion = { choices?: { message?: { content?: string } }[] };

const DEFAULT_CHAT_MAX_TOKENS = 4096;
const CHAT_TIMEOUT_MS = 60_000;

/** Strip quotes/newlines and keep titles short for the sidebar. */
export function cleanTitle(raw: string, fallback: string): string {
  const cleaned = raw
    .replace(/^["'«»\s]+|["'«»\s]+$/g, '')
    .replace(/\s+/g, ' ')
    .trim();
  const title = cleaned || fallback.trim() || 'Nova conversa';
  return title.length > 60 ? `${title.slice(0, 57).trimEnd()}...` : title;
}

/** Positive integer from env, or fallback when missing/invalid. */
export function envPositiveInt(
  config: ConfigService,
  key: string,
  fallback: number,
): number {
  const value = envNumber(config, key, fallback);
  return Number.isInteger(value) && value > 0 ? value : fallback;
}

@Injectable()
export class LlmService {
  private readonly logger = new Logger(LlmService.name);
  private readonly inference: InferenceConfig;
  private model: string;
  private readonly maxTokens: number;

  constructor(private configService: ConfigService) {
    this.inference = inferenceConfig(this.configService);
    this.model = this.configService.get('LLM_MODEL', 'llama-3.3-70b-versatile');
    this.maxTokens = envPositiveInt(
      this.configService,
      'LLM_MAX_TOKENS',
      DEFAULT_CHAT_MAX_TOKENS,
    );

    if (this.inference.enabled) {
      this.logger.log(
        `LLM client initialized (${this.inference.baseUrl}) model: ${this.model}, max_tokens: ${this.maxTokens}`,
      );
    } else {
      this.logger.warn('LLM_API_KEY not configured, using mock mode');
    }
  }

  get isMock(): boolean {
    return !this.inference.enabled;
  }

  /**
   * Generates a chat response using the full memory context.
   */
  async generateResponse(
    userMessage: string,
    context: MemoryContext,
  ): Promise<string> {
    this.logger.log('Generating LLM response');

    if (!this.inference.enabled) {
      await new Promise((resolve) => setTimeout(resolve, 500));
      return this.getMockResponse(userMessage);
    }

    try {
      const messages = buildMessages(userMessage, context);
      this.logger.log('Request sent to LLM, awaiting response...');

      const response = await inferencePost<ChatCompletion>(
        this.inference,
        '/chat/completions',
        {
          messages,
          temperature: 0.7,
          top_p: 1.0,
          max_tokens: this.maxTokens,
          model: this.model,
        },
        CHAT_TIMEOUT_MS,
      );

      const text = response.choices?.[0]?.message?.content?.trim();
      if (!text) {
        throw new LlmError('empty', LLM_ERROR_MESSAGES.empty);
      }
      return text;
    } catch (error) {
      if (error instanceof LlmError) throw error;
      const message = error instanceof Error ? error.message : String(error);
      if (message.includes('TIMEOUT')) {
        this.logger.error('LLM timeout');
        throw new LlmError('timeout', LLM_ERROR_MESSAGES.timeout);
      }
      this.logger.error(`LLM error: ${message}`);
      throw new LlmError('provider_error', LLM_ERROR_MESSAGES.provider_error);
    } finally {
      this.logger.log('Finished processing LLM response');
    }
  }

  /** Yields response tokens as the model generates them. */
  async *streamResponse(
    userMessage: string,
    context: MemoryContext,
    signal?: AbortSignal,
  ): AsyncGenerator<string> {
    this.logger.log('Streaming LLM response');

    if (!this.inference.enabled) {
      const mock = this.getMockResponse(userMessage);
      for (const piece of mock.split(/(\s+)/).filter(Boolean)) {
        if (signal?.aborted) {
          throw new StreamAbortedError();
        }
        await new Promise((resolve) => setTimeout(resolve, 18));
        yield piece;
      }
      return;
    }

    const messages = buildMessages(userMessage, context);
    try {
      yield* inferenceStream(
        this.inference,
        {
          messages,
          temperature: 0.7,
          top_p: 1.0,
          max_tokens: this.maxTokens,
          model: this.model,
        },
        CHAT_TIMEOUT_MS,
        signal,
      );
    } catch (error) {
      if (error instanceof StreamAbortedError) throw error;
      const message = error instanceof Error ? error.message : String(error);
      if (message.includes('TIMEOUT')) {
        this.logger.error('LLM timeout');
        throw new LlmError('timeout', LLM_ERROR_MESSAGES.timeout);
      }
      this.logger.error(`LLM stream error: ${message}`);
      throw new LlmError('provider_error', LLM_ERROR_MESSAGES.provider_error);
    }
  }

  /** Short sidebar title from the first user + assistant exchange. */
  async generateTitle(
    userMessage: string,
    assistantMessage: string,
  ): Promise<string> {
    const fallback = userMessage.slice(0, 60);

    if (!this.inference.enabled) {
      return cleanTitle(fallback, 'Nova conversa');
    }

    try {
      const response = await inferencePost<ChatCompletion>(
        this.inference,
        '/chat/completions',
        {
          messages: [
            {
              role: 'system',
              content: TITLE_SYSTEM_PROMPT,
            },
            {
              role: 'user',
              content: buildTitleUserPrompt(userMessage, assistantMessage),
            },
          ],
          temperature: 0.3,
          max_tokens: 24,
          model: this.model,
        },
        15_000,
      );

      return cleanTitle(
        response.choices?.[0]?.message?.content ?? '',
        fallback,
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      this.logger.warn(`Title generation failed: ${message}`);
      return cleanTitle(fallback, 'Nova conversa');
    }
  }

  /**
   * Generates a rolling summary of a conversation segment.
   * Used by RollingSummaryService when the conversation exceeds the threshold.
   * Returns null when the summary should not be persisted.
   */
  async generateSummary(messages: string[]): Promise<string | null> {
    this.logger.log(
      `Generating rolling summary for ${messages.length} messages`,
    );

    if (!this.inference.enabled) {
      this.logger.debug('Summary skipped: LLM mock mode');
      return null;
    }

    try {
      const response = await inferencePost<ChatCompletion>(
        this.inference,
        '/chat/completions',
        {
          messages: [
            {
              role: 'system',
              content: SUMMARY_SYSTEM_PROMPT,
            },
            {
              role: 'user',
              content: buildSummaryUserPrompt(messages),
            },
          ],
          temperature: 0.3,
          max_tokens: 500,
          model: this.model,
        },
        45_000,
      );

      const text = response.choices?.[0]?.message?.content?.trim();
      return text ? text : null;
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      this.logger.error(`Summary generation failed: ${message}`);
      return null;
    }
  }

  /**
   * Returns the raw model output for durable-fact extraction, or null in mock
   * mode or on failure. Never throws.
   */
  async extractMemoryOperations(
    existing: Array<{ id: string; category: string; content: string }>,
    userMessage: string,
  ): Promise<string | null> {
    if (!this.inference.enabled) {
      this.logger.debug('Memory extraction skipped: LLM mock mode');
      return null;
    }

    try {
      const response = await inferencePost<ChatCompletion>(
        this.inference,
        '/chat/completions',
        {
          messages: [
            {
              role: 'system',
              content: MEMORY_EXTRACTION_SYSTEM_PROMPT,
            },
            {
              role: 'user',
              content: buildMemoryExtractionUserPrompt(existing, userMessage),
            },
          ],
          temperature: 0,
          max_tokens: 400,
          model: this.model,
          response_format: { type: 'json_object' },
        },
        20_000,
      );

      return response.choices?.[0]?.message?.content?.trim() ?? null;
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      this.logger.warn(`Memory extraction LLM call failed: ${message}`);
      return null;
    }
  }

  private getMockResponse(userMessage: string): string {
    const responses = [
      `Olá! Você disse: "${userMessage.substring(0, 80)}..." Como posso ajudar?`,
      `Interessante! Me conte mais sobre isso.`,
      `Entendo. Vamos explorar esse assunto juntos.`,
      `Essa é uma ótima pergunta! Vou pensar sobre o que você falou.`,
      `Com base no que você disse, eu sugiro... (modo simulação)`,
    ];
    return responses[Math.floor(Math.random() * responses.length)];
  }
}
