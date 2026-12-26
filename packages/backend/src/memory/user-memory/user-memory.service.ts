import {
  BadRequestException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { envNumber } from 'src/common/config/env-number';
import { PrismaService } from 'src/prisma/prisma.service';
import { EmbeddingService } from '../services/embedding.service';
import { USER_MEMORY_LIMITS } from './user-memory.constants';
import type { UpdateUserMemoryDto } from './dto/update-user-memory.dto';
import type {
  RetrievedUserMemory,
  UserMemoryCategory,
} from './user-memory.types';
import { UserMemoryStore } from './user-memory.store';

export interface UserMemoryDto {
  id: string;
  content: string;
  category: UserMemoryCategory;
  sourceConversationId: string | null;
  sourceConversationTitle: string | null;
  createdAt: string;
  updatedAt: string;
}

@Injectable()
export class UserMemoryService {
  private readonly logger = new Logger(UserMemoryService.name);
  private readonly injectAllUpTo: number;
  private readonly topK: number;
  private readonly similarityThreshold: number;
  private readonly pinnedProfile: number;

  constructor(
    private store: UserMemoryStore,
    private prisma: PrismaService,
    private embeddingService: EmbeddingService,
    private configService: ConfigService,
  ) {
    this.injectAllUpTo = envNumber(
      this.configService,
      'USER_MEMORY_INJECT_ALL_UP_TO',
      USER_MEMORY_LIMITS.injectAllUpTo,
    );
    this.topK = envNumber(
      this.configService,
      'USER_MEMORY_TOP_K',
      USER_MEMORY_LIMITS.topK,
    );
    this.similarityThreshold = envNumber(
      this.configService,
      'USER_MEMORY_SIMILARITY_THRESHOLD',
      USER_MEMORY_LIMITS.similarityThreshold,
    );
    this.pinnedProfile = USER_MEMORY_LIMITS.pinnedProfile;
  }

  async retrieveForPrompt(
    userId: string,
    queryEmbedding: number[] | null,
  ): Promise<RetrievedUserMemory[]> {
    try {
      const total = await this.store.count(userId);
      if (total === 0) return [];

      if (total <= this.injectAllUpTo || queryEmbedding === null) {
        const rows = await this.store.listAll(userId);
        return rows.slice(0, this.injectAllUpTo).map((row) => ({
          id: row.id,
          content: row.content,
          category: row.category,
          updatedAt: row.updatedAt,
        }));
      }

      const similar = (
        await this.store.searchSimilar(userId, queryEmbedding, this.topK)
      ).filter((row) => row.similarity >= this.similarityThreshold);

      const pinned = await this.prisma.userMemory.findMany({
        where: { userId, category: 'profile' },
        orderBy: { updatedAt: 'desc' },
        take: this.pinnedProfile,
        select: {
          id: true,
          content: true,
          category: true,
          updatedAt: true,
        },
      });

      const byId = new Map<string, RetrievedUserMemory>();
      for (const row of pinned) {
        byId.set(row.id, {
          id: row.id,
          content: row.content,
          category: row.category,
          updatedAt: row.updatedAt,
        });
      }
      for (const row of similar) {
        const existing = byId.get(row.id);
        byId.set(row.id, {
          id: row.id,
          content: row.content,
          category: row.category,
          similarity: row.similarity,
          updatedAt: existing?.updatedAt ?? row.updatedAt,
        });
      }

      const pinnedIds = new Set(pinned.map((row) => row.id));
      const result = [...byId.values()].sort((a, b) => {
        const aPinned = pinnedIds.has(a.id) ? 0 : 1;
        const bPinned = pinnedIds.has(b.id) ? 0 : 1;
        if (aPinned !== bPinned) return aPinned - bPinned;
        return (b.similarity ?? 0) - (a.similarity ?? 0);
      });

      return result.slice(0, this.topK + this.pinnedProfile);
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      this.logger.error(`User memory retrieval failed: ${message}`);
      return [];
    }
  }

  async listForUser(userId: string): Promise<{
    memories: UserMemoryDto[];
    total: number;
  }> {
    const rows = await this.prisma.userMemory.findMany({
      where: { userId },
      orderBy: { updatedAt: 'desc' },
      include: {
        sourceConversation: { select: { title: true } },
      },
    });

    return {
      memories: rows.map((row) => this.toDto(row)),
      total: rows.length,
    };
  }

  async updateForUser(
    userId: string,
    id: string,
    dto: UpdateUserMemoryDto,
  ): Promise<UserMemoryDto> {
    if (dto.content === undefined && dto.category === undefined) {
      throw new BadRequestException('Informe o conteúdo ou a categoria');
    }

    const existing = await this.prisma.userMemory.findFirst({
      where: { id, userId },
    });
    if (!existing) {
      throw new NotFoundException('Memória não encontrada');
    }

    const content = dto.content ?? existing.content;
    let embedding: number[] | null = null;
    if (dto.content !== undefined && !this.embeddingService.isMock) {
      try {
        embedding = await this.embeddingService.generateEmbedding(content);
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error);
        this.logger.warn(
          `User memory edit embedding failed; saving without vector: ${message}`,
        );
        embedding = null;
      }
    } else if (dto.content === undefined) {
      // category-only update: keep existing embedding via Prisma (no vector write)
      const updated = await this.prisma.userMemory.update({
        where: { id },
        data: { category: dto.category },
        include: {
          sourceConversation: { select: { title: true } },
        },
      });
      return this.toDto(updated);
    }

    await this.store.updateContent(id, {
      content,
      category: dto.category,
      embedding: this.embeddingService.isMock ? null : embedding,
    });

    const updated = await this.prisma.userMemory.findFirst({
      where: { id, userId },
      include: {
        sourceConversation: { select: { title: true } },
      },
    });
    if (!updated) {
      throw new NotFoundException('Memória não encontrada');
    }
    return this.toDto(updated);
  }

  async deleteForUser(userId: string, id: string): Promise<{ ok: true }> {
    const result = await this.prisma.userMemory.deleteMany({
      where: { id, userId },
    });
    if (result.count === 0) {
      throw new NotFoundException('Memória não encontrada');
    }
    return { ok: true };
  }

  async clearForUser(userId: string): Promise<{ ok: true; deleted: number }> {
    const result = await this.prisma.userMemory.deleteMany({
      where: { userId },
    });
    return { ok: true, deleted: result.count };
  }

  private toDto(row: {
    id: string;
    content: string;
    category: UserMemoryCategory;
    sourceConversationId: string | null;
    createdAt: Date;
    updatedAt: Date;
    sourceConversation?: { title: string } | null;
  }): UserMemoryDto {
    return {
      id: row.id,
      content: row.content,
      category: row.category,
      sourceConversationId: row.sourceConversationId,
      sourceConversationTitle: row.sourceConversation?.title ?? null,
      createdAt: row.createdAt.toISOString(),
      updatedAt: row.updatedAt.toISOString(),
    };
  }
}
