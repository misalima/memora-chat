import { Injectable } from '@nestjs/common';
import { PrismaService } from 'src/prisma/prisma.service';
import type { UserMemoryCategory } from './user-memory.types';
import { isUserMemoryCategory } from './user-memory.types';

export interface UserMemoryRow {
  id: string;
  content: string;
  category: UserMemoryCategory;
  sourceConversationId: string | null;
  createdAt: Date;
  updatedAt: Date;
}

export type UserMemoryScoredRow = UserMemoryRow & { similarity: number };

interface RawMemoryRow {
  id: string;
  content: string;
  category: string;
  sourceConversationId: string | null;
  createdAt: Date;
  updatedAt: Date;
  similarity?: number | string;
}

function toCategory(value: string): UserMemoryCategory {
  return isUserMemoryCategory(value) ? value : 'context';
}

function toRow(row: RawMemoryRow): UserMemoryRow {
  return {
    id: row.id,
    content: row.content,
    category: toCategory(row.category),
    sourceConversationId: row.sourceConversationId,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

function toScoredRow(row: RawMemoryRow): UserMemoryScoredRow {
  return {
    ...toRow(row),
    similarity: Number(row.similarity),
  };
}

function vectorLiteral(embedding: number[] | null): string | null {
  return embedding ? `[${embedding.join(',')}]` : null;
}

@Injectable()
export class UserMemoryStore {
  constructor(private prisma: PrismaService) {}

  count(userId: string): Promise<number> {
    return this.prisma.userMemory.count({ where: { userId } });
  }

  /** Todas as memórias do usuário, mais recentes primeiro (sem embedding). */
  async listAll(userId: string): Promise<UserMemoryRow[]> {
    const rows = await this.prisma.userMemory.findMany({
      where: { userId },
      orderBy: { updatedAt: 'desc' },
      select: {
        id: true,
        content: true,
        category: true,
        sourceConversationId: true,
        createdAt: true,
        updatedAt: true,
      },
    });
    return rows.map((row) => ({
      ...row,
      category: toCategory(row.category),
    }));
  }

  /** Top K por similaridade de cosseno, já com o score. Ignora linhas sem embedding. */
  async searchSimilar(
    userId: string,
    embedding: number[],
    topK: number,
  ): Promise<UserMemoryScoredRow[]> {
    const rows = await this.prisma.$queryRawUnsafe<RawMemoryRow[]>(
      `SELECT id, content, category, "sourceConversationId", "createdAt", "updatedAt",
              1 - (embedding <=> $1::vector) AS similarity
       FROM "UserMemory"
       WHERE "userId" = $2
         AND embedding IS NOT NULL
       ORDER BY embedding <=> $1::vector
       LIMIT $3`,
      vectorLiteral(embedding),
      userId,
      topK,
    );
    return rows.map(toScoredRow);
  }

  /** Até `limit` memórias mais parecidas com o texto do turno, para o extrator. */
  findCandidates(
    userId: string,
    embedding: number[],
    limit: number,
  ): Promise<UserMemoryScoredRow[]> {
    return this.searchSimilar(userId, embedding, limit);
  }

  /** Maior similaridade entre um vetor e as memórias do usuário. */
  async nearestSimilarity(
    userId: string,
    embedding: number[],
    excludeId?: string,
  ): Promise<{ id: string; similarity: number } | null> {
    const rows = await this.prisma.$queryRawUnsafe<
      Array<{ id: string; similarity: number | string }>
    >(
      `SELECT id, 1 - (embedding <=> $1::vector) AS similarity
       FROM "UserMemory"
       WHERE "userId" = $2
         AND embedding IS NOT NULL
         AND ($3::text IS NULL OR id <> $3)
       ORDER BY embedding <=> $1::vector
       LIMIT 1`,
      vectorLiteral(embedding),
      userId,
      excludeId ?? null,
    );
    const nearest = rows[0];
    if (!nearest) return null;
    return { id: nearest.id, similarity: Number(nearest.similarity) };
  }

  /** Cria a memória e grava o embedding (null quando não há embedding real). */
  async insert(data: {
    userId: string;
    content: string;
    category: UserMemoryCategory;
    sourceConversationId: string | null;
    embedding: number[] | null;
  }): Promise<string> {
    const id = crypto.randomUUID();
    await this.prisma.$executeRawUnsafe(
      `INSERT INTO "UserMemory" (id, "userId", content, category, embedding, "sourceConversationId", "createdAt", "updatedAt")
       VALUES ($1, $2, $3, $4::"UserMemoryCategory", $5::vector, $6, NOW(), NOW())`,
      id,
      data.userId,
      data.content,
      data.category,
      vectorLiteral(data.embedding),
      data.sourceConversationId,
    );
    return id;
  }

  /** Atualiza conteúdo/categoria e o embedding. */
  async updateContent(
    id: string,
    data: {
      content: string;
      category?: UserMemoryCategory;
      embedding: number[] | null;
    },
  ): Promise<void> {
    if (data.category !== undefined) {
      await this.prisma.$executeRawUnsafe(
        `UPDATE "UserMemory"
         SET content = $2,
             category = $3::"UserMemoryCategory",
             embedding = $4::vector,
             "updatedAt" = NOW()
         WHERE id = $1`,
        id,
        data.content,
        data.category,
        vectorLiteral(data.embedding),
      );
      return;
    }

    await this.prisma.$executeRawUnsafe(
      `UPDATE "UserMemory"
       SET content = $2,
           embedding = $3::vector,
           "updatedAt" = NOW()
       WHERE id = $1`,
      id,
      data.content,
      vectorLiteral(data.embedding),
    );
  }
}
