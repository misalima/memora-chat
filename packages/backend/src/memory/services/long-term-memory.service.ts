import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { envNumber } from 'src/common/config/env-number';
import { toMessageRole } from 'src/common/types/message-role';
import { EmbeddingService } from './embedding.service';
import { VectorStoreService } from './vector-store.service';
import { RelevantMessage } from '../interfaces';

/**
 * Long-Term Memory (RAG): retrieves semantically similar past messages
 * by embedding the current query and searching pgvector.
 */
@Injectable()
export class LongTermMemoryService {
  private readonly logger = new Logger(LongTermMemoryService.name);
  private readonly topK: number;
  private readonly similarityThreshold: number;
  private readonly shortTermLimit: number;

  constructor(
    private embeddingService: EmbeddingService,
    private vectorStoreService: VectorStoreService,
    private configService: ConfigService,
  ) {
    this.topK = envNumber(this.configService, 'MEMORY_LONG_TERM_TOP_K', 5);
    this.similarityThreshold = envNumber(
      this.configService,
      'MEMORY_SIMILARITY_THRESHOLD',
      0.5,
    );
    this.shortTermLimit = envNumber(
      this.configService,
      'MEMORY_SHORT_TERM_LIMIT',
      10,
    );
  }

  async retrieveRelevantContext(
    query: string,
    conversationId: string,
    excludeMessageId?: string,
  ): Promise<RelevantMessage[]> {
    try {
      const queryEmbedding =
        await this.embeddingService.generateEmbedding(query);

      this.logger.log(
        `Long-term memory: query embedded (conversation ${conversationId})`,
      );

      const results = await this.vectorStoreService.searchSimilar(
        queryEmbedding,
        conversationId,
        this.topK,
        { excludeMessageId, shortTermLimit: this.shortTermLimit },
      );

      const relevant = results
        .filter((r) => Number(r.similarity) >= this.similarityThreshold)
        .map((r) => ({
          messageId: r.messageId,
          content: r.content,
          role: toMessageRole(r.role),
          similarity: Number(r.similarity),
          createdAt: r.createdAt,
        }));

      this.logger.debug(
        `RAG retrieved ${relevant.length}/${results.length} messages above threshold ${this.similarityThreshold}`,
      );

      return relevant;
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      this.logger.error(`Long-term memory retrieval failed: ${message}`);
      return [];
    }
  }
}
