import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { envNumber } from 'src/common/config/env-number';
import { IEmbeddingProvider } from '../interfaces';

type GeminiEmbedBody = { embedding?: { values?: unknown } };

/** Gemini embedContent body. Throws unless `values` has exactly `dimensions` numbers. */
export function readGeminiEmbedding(
  body: unknown,
  dimensions: number,
): number[] {
  const values = (body as GeminiEmbedBody)?.embedding?.values;
  if (!Array.isArray(values) || values.length !== dimensions) {
    const got = Array.isArray(values) ? values.length : 'missing';
    throw new Error(`Gemini embedding length ${got}, expected ${dimensions}`);
  }
  return values as number[];
}

/**
 * Embeds text with Gemini (`embedContent`). Chat uses a separate OpenAI-compatible host.
 */
@Injectable()
export class EmbeddingService implements IEmbeddingProvider {
  private readonly logger = new Logger(EmbeddingService.name);
  private readonly apiKey: string;
  private readonly model: string;
  private readonly dimensions: number;
  private readonly maxRetries = 3;

  constructor(private configService: ConfigService) {
    this.apiKey = (
      this.configService.get<string>('EMBEDDING_API_KEY') ?? ''
    ).trim();
    this.model = this.configService.get<string>(
      'EMBEDDING_MODEL',
      'gemini-embedding-2',
    );
    this.dimensions = envNumber(
      this.configService,
      'EMBEDDING_DIMENSIONS',
      1536,
    );

    if (this.apiKey) {
      this.logger.log(
        `Embedding client initialized — model: ${this.model}, dimensions: ${this.dimensions}`,
      );
    } else {
      this.logger.warn(
        'EMBEDDING_API_KEY not configured, embedding service will use mock vectors',
      );
    }
  }

  get isMock(): boolean {
    return !this.apiKey;
  }

  async generateEmbedding(text: string): Promise<number[]> {
    const [embedding] = await this.generateEmbeddings([text]);
    return embedding;
  }

  async generateEmbeddings(texts: string[]): Promise<number[][]> {
    this.logger.log(
      `[EmbeddingService] Generating embedding for ${texts.length} messages`,
    );
    if (!this.apiKey) {
      this.logger.warn(
        'Using mock embeddings (no EMBEDDING_API_KEY configured)',
      );
      return texts.map(() => this.generateMockEmbedding());
    }

    for (let attempt = 1; attempt <= this.maxRetries; attempt++) {
      this.logger.log(
        `[EmbeddingService] Attempt ${attempt}/${this.maxRetries}`,
      );
      try {
        const embeddings: number[][] = [];
        for (const text of texts) {
          embeddings.push(await this.embedOne(text));
        }
        this.logger.debug(
          `Generated ${embeddings.length} embeddings successfully`,
        );
        return embeddings;
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error);
        this.logger.warn(
          `Embedding attempt ${attempt}/${this.maxRetries} failed: ${message}`,
        );

        if (attempt === this.maxRetries) {
          this.logger.error(
            `Embedding failed after ${this.maxRetries} attempts: ${message}`,
          );
          throw error;
        }

        await new Promise((resolve) =>
          setTimeout(resolve, 1000 * Math.pow(2, attempt - 1)),
        );
      }
    }

    throw new Error(`Embedding failed after ${this.maxRetries} attempts`);
  }

  private async embedOne(text: string): Promise<number[]> {
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${this.model}:embedContent`;
    let response: Response;
    try {
      response = await fetch(url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-goog-api-key': this.apiKey,
        },
        body: JSON.stringify({
          content: { parts: [{ text }] },
          output_dimensionality: this.dimensions,
        }),
        signal: AbortSignal.timeout(15_000),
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
      throw new Error(`Embedding ${response.status}: ${await response.text()}`);
    }

    return readGeminiEmbedding(await response.json(), this.dimensions);
  }

  private generateMockEmbedding(): number[] {
    return Array.from(
      { length: this.dimensions },
      () => (Math.random() - 0.5) * 0.1,
    );
  }
}
