import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from 'src/prisma/prisma.service';
import { VectorSearchResult } from '../interfaces';

/**
 * Handles persistence and retrieval of vector embeddings in PostgreSQL via pgvector.
 * Uses Prisma's $queryRawUnsafe / $executeRawUnsafe for vector operations
 * since Prisma doesn't natively support the vector type.
 */
@Injectable()
export class VectorStoreService {
  private readonly logger = new Logger(VectorStoreService.name);

  constructor(private prisma: PrismaService) {}

  /**
   * Persists an embedding vector for a given message.
   * Uses raw SQL because Prisma can't handle Unsupported("vector") fields via the ORM.
   */
  async saveEmbedding(messageId: string, embedding: number[]): Promise<void> {
    const vectorString = `[${embedding.join(',')}]`;

    try {
      await this.prisma.$executeRawUnsafe(
        `INSERT INTO "MessageEmbedding" (id, "messageId", embedding, "createdAt")
         VALUES (gen_random_uuid(), $1, $2::vector, NOW())
         ON CONFLICT ("messageId") DO UPDATE SET embedding = $2::vector`,
        messageId,
        vectorString,
      );
      this.logger.debug(`Saved embedding for message ${messageId}`);
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      this.logger.error(
        `Failed to save embedding for message ${messageId}: ${message}`,
      );
      throw error;
    }
  }

  /**
   * Performs cosine similarity search against embeddings in a conversation.
   * Excludes the current message and the short-term window so RAG does not
   * duplicate context already sent to the LLM.
   * `recent.id` is a primary key and never null, so NOT IN is safe here.
   */
  async searchSimilar(
    queryEmbedding: number[],
    conversationId: string,
    topK: number,
    options: { excludeMessageId?: string; shortTermLimit: number },
  ): Promise<VectorSearchResult[]> {
    const vectorString = `[${queryEmbedding.join(',')}]`;
    const excludeMessageId = options.excludeMessageId ?? null;

    try {
      const results = await this.prisma.$queryRawUnsafe<VectorSearchResult[]>(
        `SELECT
           me.id,
           me."messageId",
           m.content,
           m.role,
           m."createdAt",
           1 - (me.embedding <=> $1::vector) AS similarity
         FROM "MessageEmbedding" me
         JOIN "Message" m ON m.id = me."messageId"
         WHERE m."conversationId" = $2
           AND ($4::text IS NULL OR m.id <> $4)
           AND m.id NOT IN (
             SELECT recent.id
             FROM "Message" recent
             WHERE recent."conversationId" = $2
               AND ($4::text IS NULL OR recent.id <> $4)
             ORDER BY recent."createdAt" DESC, recent.id DESC
             LIMIT $5
           )
         ORDER BY me.embedding <=> $1::vector
         LIMIT $3`,
        vectorString,
        conversationId,
        topK,
        excludeMessageId,
        options.shortTermLimit,
      );

      this.logger.debug(
        `Vector search returned ${results.length} results for conversation ${conversationId}`,
      );
      return results;
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      this.logger.error(`Vector search failed: ${message}`);
      return [];
    }
  }
}
