import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { envNumber } from 'src/common/config/env-number';
import { LlmService } from 'src/llm/llm.service';
import { PrismaService } from 'src/prisma/prisma.service';
import { EmbeddingService } from '../services/embedding.service';
import {
  normalizeFact,
  parseMemoryOperations,
} from './parse-memory-operations';
import { USER_MEMORY_LIMITS } from './user-memory.constants';
import type { MemoryOperation } from './user-memory.types';
import { UserMemoryStore, type UserMemoryScoredRow } from './user-memory.store';

interface ExtractionTurn {
  userId: string;
  conversationId: string;
  userMessage: string;
}

@Injectable()
export class UserMemoryExtractionService {
  private readonly logger = new Logger(UserMemoryExtractionService.name);
  private readonly running = new Set<string>();
  private readonly pending = new Map<string, ExtractionTurn>();
  private readonly idleWaiters = new Map<string, Array<() => void>>();
  private readonly maxPerUser: number;
  private readonly extractionCandidates: number;
  private readonly duplicateThreshold: number;

  constructor(
    private store: UserMemoryStore,
    private prisma: PrismaService,
    private llmService: LlmService,
    private embeddingService: EmbeddingService,
    private configService: ConfigService,
  ) {
    this.maxPerUser = envNumber(
      this.configService,
      'USER_MEMORY_MAX_PER_USER',
      USER_MEMORY_LIMITS.maxPerUser,
    );
    this.extractionCandidates = USER_MEMORY_LIMITS.extractionCandidates;
    this.duplicateThreshold = USER_MEMORY_LIMITS.duplicateThreshold;
  }

  /** Fire-and-forget entry point. Never rejects. */
  schedule(turn: ExtractionTurn): void {
    if (this.running.has(turn.userId)) {
      this.pending.set(turn.userId, turn);
      return;
    }

    this.running.add(turn.userId);
    void this.runQueue(turn);
  }

  /** Resolves when the user's queue is idle. Used by tests. */
  whenIdle(userId: string): Promise<void> {
    if (!this.running.has(userId)) {
      return Promise.resolve();
    }
    return new Promise((resolve) => {
      const waiters = this.idleWaiters.get(userId) ?? [];
      waiters.push(resolve);
      this.idleWaiters.set(userId, waiters);
    });
  }

  private async runQueue(initial: ExtractionTurn): Promise<void> {
    let current: ExtractionTurn | undefined = initial;
    try {
      while (current) {
        await this.extract(current);
        current = this.pending.get(initial.userId);
        if (current) {
          this.pending.delete(initial.userId);
        }
      }
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      this.logger.error(
        `User memory extraction queue failed for ${initial.userId}: ${message}`,
      );
    } finally {
      this.running.delete(initial.userId);
      this.pending.delete(initial.userId);
      const waiters = this.idleWaiters.get(initial.userId) ?? [];
      this.idleWaiters.delete(initial.userId);
      for (const resolve of waiters) resolve();
    }
  }

  private async extract(turn: ExtractionTurn): Promise<void> {
    if (this.llmService.isMock) {
      this.logger.debug('User memory extraction skipped: LLM mock mode');
      return;
    }

    const userMessage = turn.userMessage.trim();
    if (userMessage.length < 8) {
      return;
    }

    try {
      const candidates = await this.loadCandidates(turn.userId, userMessage);
      const knownIds = new Set(candidates.map((row) => row.id));
      const raw = await this.llmService.extractMemoryOperations(
        candidates.map((row) => ({
          id: row.id,
          category: row.category,
          content: row.content,
        })),
        userMessage,
      );
      const operations = parseMemoryOperations(raw, knownIds);
      if (operations.length === 0) {
        this.logger.debug(
          `User memory extraction for user ${turn.userId}: no operations`,
        );
        return;
      }

      let added = 0;
      let updated = 0;
      let deleted = 0;
      let skipped = 0;

      for (const operation of operations) {
        const result = await this.applyOperation(turn, operation, candidates);
        if (result === 'add') added += 1;
        else if (result === 'update') updated += 1;
        else if (result === 'delete') deleted += 1;
        else skipped += 1;
      }

      this.logger.log(
        `User memory extraction for user ${turn.userId}: +${added} ~${updated} -${deleted} (skipped ${skipped})`,
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      this.logger.warn(
        `User memory extraction failed for user ${turn.userId}: ${message}`,
      );
    }
  }

  private async loadCandidates(
    userId: string,
    userMessage: string,
  ): Promise<
    Array<
      | UserMemoryScoredRow
      | {
          id: string;
          content: string;
          category: UserMemoryScoredRow['category'];
          sourceConversationId: string | null;
          createdAt: Date;
          updatedAt: Date;
          similarity?: number;
        }
    >
  > {
    if (this.embeddingService.isMock) {
      const recent = await this.store.listAll(userId);
      return recent.slice(0, this.extractionCandidates);
    }

    try {
      const embedding =
        await this.embeddingService.generateEmbedding(userMessage);
      const similar = await this.store.findCandidates(
        userId,
        embedding,
        this.extractionCandidates,
      );
      if (similar.length >= this.extractionCandidates) {
        return similar;
      }

      const recent = await this.store.listAll(userId);
      const byId = new Map(similar.map((row) => [row.id, row]));
      for (const row of recent) {
        if (byId.size >= this.extractionCandidates) break;
        if (!byId.has(row.id)) {
          byId.set(row.id, { ...row, similarity: 0 });
        }
      }
      return [...byId.values()];
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      this.logger.warn(
        `Candidate embedding failed; using recent memories: ${message}`,
      );
      const recent = await this.store.listAll(userId);
      return recent.slice(0, this.extractionCandidates);
    }
  }

  private async applyOperation(
    turn: ExtractionTurn,
    operation: MemoryOperation,
    candidates: Array<{ id: string; content: string }>,
  ): Promise<'add' | 'update' | 'delete' | 'skip'> {
    if (operation.action === 'delete') {
      await this.prisma.userMemory.deleteMany({
        where: { id: operation.targetId, userId: turn.userId },
      });
      return 'delete';
    }

    if (operation.action === 'update') {
      const content = operation.content
        .replace(/\s+/g, ' ')
        .trim()
        .slice(0, USER_MEMORY_LIMITS.maxContentLength);
      const embedding = await this.embedContent(content);

      if (embedding) {
        const nearest = await this.store.nearestSimilarity(
          turn.userId,
          embedding,
          operation.targetId,
        );
        if (nearest && nearest.similarity >= this.duplicateThreshold) {
          await this.prisma.userMemory.deleteMany({
            where: { id: operation.targetId, userId: turn.userId },
          });
          return 'delete';
        }
      }

      await this.store.updateContent(operation.targetId, {
        content,
        category: operation.category,
        embedding,
      });
      return 'update';
    }

    // add
    const content = operation.content
      .replace(/\s+/g, ' ')
      .trim()
      .slice(0, USER_MEMORY_LIMITS.maxContentLength);
    const normalized = normalizeFact(content);

    const existingText = await this.prisma.userMemory.findMany({
      where: { userId: turn.userId },
      select: { content: true },
    });
    if (
      existingText.some((row) => normalizeFact(row.content) === normalized) ||
      candidates.some((row) => normalizeFact(row.content) === normalized)
    ) {
      return 'skip';
    }

    const embedding = await this.embedContent(content);
    if (embedding) {
      const nearest = await this.store.nearestSimilarity(
        turn.userId,
        embedding,
      );
      if (nearest && nearest.similarity >= this.duplicateThreshold) {
        return 'skip';
      }
    }

    const count = await this.store.count(turn.userId);
    if (count >= this.maxPerUser) {
      this.logger.warn(`User memory limit reached for user ${turn.userId}`);
      return 'skip';
    }

    await this.store.insert({
      userId: turn.userId,
      content,
      category: operation.category,
      sourceConversationId: turn.conversationId,
      embedding,
    });
    return 'add';
  }

  private async embedContent(content: string): Promise<number[] | null> {
    if (this.embeddingService.isMock) return null;
    try {
      return await this.embeddingService.generateEmbedding(content);
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      this.logger.warn(
        `User memory embedding failed; saving without vector: ${message}`,
      );
      return null;
    }
  }
}
