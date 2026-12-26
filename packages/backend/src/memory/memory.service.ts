import { Injectable, Logger } from '@nestjs/common';
import { MemoryContext } from './interfaces';
import { ShortTermMemoryService } from './services/short-term-memory.service';
import { LongTermMemoryService } from './services/long-term-memory.service';
import { RollingSummaryService } from './services/rolling-summary.service';
import { EmbeddingService } from './services/embedding.service';
import { VectorStoreService } from './services/vector-store.service';
import { UserMemoryService } from './user-memory/user-memory.service';

/**
 * Orchestrator that assembles conversation context from all 4 memory layers:
 *   1. Short-term (recent messages)
 *   2. Long-term / RAG (semantically similar past messages)
 *   3. Rolling Summary (compressed history)
 *   4. User memories (durable facts across conversations)
 *
 * Also handles persisting new messages as embeddings for future retrieval.
 */
@Injectable()
export class MemoryService {
  private readonly logger = new Logger(MemoryService.name);

  constructor(
    private shortTermMemory: ShortTermMemoryService,
    private longTermMemory: LongTermMemoryService,
    private rollingSummary: RollingSummaryService,
    private embeddingService: EmbeddingService,
    private vectorStore: VectorStoreService,
    private userMemory: UserMemoryService,
  ) {}

  /**
   * Builds the full memory context for a conversation turn.
   * Generates the query embedding once and runs the 4 retrievals in parallel.
   */
  async buildContext(
    userId: string,
    conversationId: string,
    currentQuery: string,
    excludeMessageId?: string,
  ): Promise<MemoryContext> {
    this.logger.log(`Building context for conversation ${conversationId}`);

    // Fire rolling summary check (non-blocking — don't delay the response)
    this.rollingSummary
      .checkAndSummarize(conversationId)
      .catch((err: unknown) => {
        const message = err instanceof Error ? err.message : String(err);
        this.logger.error(`Background summary check failed: ${message}`);
      });

    const queryEmbedding = this.embeddingService.isMock
      ? null
      : await this.embeddingService
          .generateEmbedding(currentQuery)
          .catch((error: unknown) => {
            const message =
              error instanceof Error ? error.message : String(error);
            this.logger.error(`Query embedding failed: ${message}`);
            return null;
          });

    const [recentMessages, relevantMessages, summary, userMemories] =
      await Promise.all([
        this.shortTermMemory.getRecentMessages(
          conversationId,
          excludeMessageId,
        ),
        this.longTermMemory.retrieveRelevantContext(
          conversationId,
          queryEmbedding,
          excludeMessageId,
        ),
        this.rollingSummary.getLatestSummary(conversationId),
        this.userMemory.retrieveForPrompt(userId, queryEmbedding),
      ]);

    this.logger.log(
      `Context built — recent: ${recentMessages.length}, relevant: ${relevantMessages.length}, summary: ${summary ? 'yes' : 'no'}, userMemories: ${userMemories.length}`,
    );

    return {
      summary,
      relevantMessages,
      recentMessages,
      userMemories,
    };
  }

  /**
   * Generates and persists an embedding for a message.
   * Called asynchronously after each user/assistant message is saved.
   */
  async persistMessage(messageId: string, content: string): Promise<void> {
    try {
      const embedding = await this.embeddingService.generateEmbedding(content);
      await this.vectorStore.saveEmbedding(messageId, embedding);
      this.logger.debug(`Persisted embedding for message ${messageId}`);
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      // Embedding persistence is non-critical — log and continue
      this.logger.error(
        `Failed to persist embedding for ${messageId}: ${message}`,
      );
    }
  }
}
