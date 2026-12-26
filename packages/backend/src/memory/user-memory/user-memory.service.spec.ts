import { BadRequestException, NotFoundException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PrismaService } from 'src/prisma/prisma.service';
import { EmbeddingService } from '../services/embedding.service';
import { UserMemoryService } from './user-memory.service';
import { UserMemoryStore } from './user-memory.store';

function memoryRow(
  id: string,
  overrides: Partial<{
    content: string;
    category: 'profile' | 'preference' | 'project' | 'context';
    similarity: number;
    updatedAt: Date;
  }> = {},
) {
  return {
    id,
    content: overrides.content ?? `fato ${id}`,
    category: overrides.category ?? 'context',
    sourceConversationId: null,
    createdAt: new Date('2026-01-01T00:00:00.000Z'),
    updatedAt: overrides.updatedAt ?? new Date('2026-01-02T00:00:00.000Z'),
    ...(overrides.similarity !== undefined
      ? { similarity: overrides.similarity }
      : {}),
  };
}

function setup() {
  const store = {
    count: jest.fn(),
    listAll: jest.fn(),
    searchSimilar: jest.fn(),
    updateContent: jest.fn().mockResolvedValue(undefined),
  };
  const prisma = {
    userMemory: {
      findMany: jest.fn(),
      findFirst: jest.fn(),
      update: jest.fn(),
      deleteMany: jest.fn(),
    },
  };
  const embedding = {
    isMock: false,
    generateEmbedding: jest.fn().mockResolvedValue([0.1, 0.2]),
  };
  const config = { get: () => undefined };
  const service = new UserMemoryService(
    store as unknown as UserMemoryStore,
    prisma as unknown as PrismaService,
    embedding as unknown as EmbeddingService,
    config as unknown as ConfigService,
  );
  return { service, store, prisma, embedding };
}

describe('UserMemoryService.retrieveForPrompt', () => {
  it('returns an empty list when the user has no memories', async () => {
    const { service, store } = setup();
    store.count.mockResolvedValue(0);

    await expect(service.retrieveForPrompt('user-1', [0.1])).resolves.toEqual(
      [],
    );
    expect(store.listAll).not.toHaveBeenCalled();
    expect(store.searchSimilar).not.toHaveBeenCalled();
  });

  it('injects all memories when total is at or below 30', async () => {
    const { service, store } = setup();
    store.count.mockResolvedValue(5);
    store.listAll.mockResolvedValue([
      memoryRow('1'),
      memoryRow('2'),
      memoryRow('3'),
      memoryRow('4'),
      memoryRow('5'),
    ]);

    const result = await service.retrieveForPrompt('user-1', [0.1]);

    expect(store.searchSimilar).not.toHaveBeenCalled();
    expect(result).toHaveLength(5);
    expect(result[0]).not.toHaveProperty('similarity');
  });

  it('searches by similarity above 30 and pins recent profile facts', async () => {
    const { service, store, prisma } = setup();
    store.count.mockResolvedValue(31);
    store.searchSimilar.mockResolvedValue([
      memoryRow('s1', { similarity: 0.9, category: 'project' }),
      memoryRow('s2', { similarity: 0.4, category: 'context' }),
      memoryRow('p1', { similarity: 0.7, category: 'profile' }),
    ]);
    prisma.userMemory.findMany.mockResolvedValue([
      memoryRow('p1', { category: 'profile' }),
      memoryRow('p2', { category: 'profile' }),
      memoryRow('p3', { category: 'profile' }),
    ]);

    const result = await service.retrieveForPrompt('user-1', [0.1, 0.2]);

    expect(store.searchSimilar).toHaveBeenCalledWith('user-1', [0.1, 0.2], 10);
    expect(result.map((row) => row.id)).toEqual(['p1', 'p2', 'p3', 's1']);
    expect(result.find((row) => row.id === 'p1')?.similarity).toBe(0.7);
    expect(result.find((row) => row.id === 's2')).toBeUndefined();
  });

  it('lists by date when the query embedding is null', async () => {
    const { service, store } = setup();
    store.count.mockResolvedValue(40);
    store.listAll.mockResolvedValue(
      Array.from({ length: 40 }, (_, i) => memoryRow(`m${i}`)),
    );

    const result = await service.retrieveForPrompt('user-1', null);

    expect(store.searchSimilar).not.toHaveBeenCalled();
    expect(result).toHaveLength(30);
  });

  it('returns an empty list when the store throws', async () => {
    const { service, store } = setup();
    store.count.mockRejectedValue(new Error('db down'));

    await expect(service.retrieveForPrompt('user-1', [0.1])).resolves.toEqual(
      [],
    );
  });
});

describe('UserMemoryService ownership', () => {
  it('rejects PATCH without fields', async () => {
    const { service } = setup();
    await expect(
      service.updateForUser('user-1', 'mem-1', {}),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it('returns NotFoundException when updating another user memory', async () => {
    const { service, prisma } = setup();
    prisma.userMemory.findFirst.mockResolvedValue(null);

    await expect(
      service.updateForUser('user-1', 'mem-1', { content: 'novo' }),
    ).rejects.toBeInstanceOf(NotFoundException);
  });

  it('returns NotFoundException when deleting another user memory', async () => {
    const { service, prisma } = setup();
    prisma.userMemory.deleteMany.mockResolvedValue({ count: 0 });

    await expect(
      service.deleteForUser('user-1', 'mem-1'),
    ).rejects.toBeInstanceOf(NotFoundException);
  });
});
