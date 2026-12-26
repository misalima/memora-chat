import { ConfigService } from '@nestjs/config';
import { LlmService } from 'src/llm/llm.service';
import { PrismaService } from 'src/prisma/prisma.service';
import { EmbeddingService } from '../services/embedding.service';
import { UserMemoryExtractionService } from './user-memory-extraction.service';
import { UserMemoryStore } from './user-memory.store';

function setup(overrides?: { llmMock?: boolean; embeddingMock?: boolean }) {
  const store = {
    count: jest.fn().mockResolvedValue(0),
    listAll: jest.fn().mockResolvedValue([]),
    findCandidates: jest.fn().mockResolvedValue([]),
    nearestSimilarity: jest.fn().mockResolvedValue(null),
    insert: jest.fn().mockResolvedValue('new-id'),
    updateContent: jest.fn().mockResolvedValue(undefined),
  };
  const prisma = {
    userMemory: {
      findMany: jest.fn().mockResolvedValue([]),
      deleteMany: jest.fn().mockResolvedValue({ count: 1 }),
    },
  };
  const llm = {
    isMock: overrides?.llmMock ?? false,
    extractMemoryOperations: jest.fn().mockResolvedValue(
      JSON.stringify({
        operations: [
          {
            action: 'add',
            content: 'Trabalha com NestJS',
            category: 'profile',
          },
        ],
      }),
    ),
  };
  const embedding = {
    isMock: overrides?.embeddingMock ?? false,
    generateEmbedding: jest.fn().mockResolvedValue([0.1, 0.2]),
  };
  const config = { get: () => undefined };
  const service = new UserMemoryExtractionService(
    store as unknown as UserMemoryStore,
    prisma as unknown as PrismaService,
    llm as unknown as LlmService,
    embedding as unknown as EmbeddingService,
    config as unknown as ConfigService,
  );
  return { service, store, prisma, llm, embedding };
}

const longMessage = 'Eu trabalho como desenvolvedor backend com NestJS';

describe('UserMemoryExtractionService', () => {
  it('does not write when the LLM is in mock mode', async () => {
    const { service, store, llm } = setup({ llmMock: true });

    service.schedule({
      userId: 'user-1',
      conversationId: 'conv-1',
      userMessage: longMessage,
    });
    await service.whenIdle('user-1');

    expect(llm.extractMemoryOperations).not.toHaveBeenCalled();
    expect(store.insert).not.toHaveBeenCalled();
  });

  it('skips short user messages', async () => {
    const { service, llm } = setup();

    service.schedule({
      userId: 'user-1',
      conversationId: 'conv-1',
      userMessage: 'ok',
    });
    await service.whenIdle('user-1');

    expect(llm.extractMemoryOperations).not.toHaveBeenCalled();
  });

  it('inserts a new fact with the source conversation id', async () => {
    const { service, store } = setup();

    service.schedule({
      userId: 'user-1',
      conversationId: 'conv-1',
      userMessage: longMessage,
    });
    await service.whenIdle('user-1');

    expect(store.insert).toHaveBeenCalledWith(
      expect.objectContaining({
        userId: 'user-1',
        content: 'Trabalha com NestJS',
        category: 'profile',
        sourceConversationId: 'conv-1',
      }),
    );
  });

  it('skips text duplicates and high-similarity duplicates', async () => {
    const { service, store, prisma, llm } = setup();
    prisma.userMemory.findMany.mockResolvedValue([
      { content: 'Trabalha com NestJS' },
    ]);
    llm.extractMemoryOperations.mockResolvedValue(
      JSON.stringify({
        operations: [
          {
            action: 'add',
            content: 'Trabalha com NestJS!',
            category: 'profile',
          },
        ],
      }),
    );

    service.schedule({
      userId: 'user-1',
      conversationId: 'conv-1',
      userMessage: longMessage,
    });
    await service.whenIdle('user-1');
    expect(store.insert).not.toHaveBeenCalled();

    prisma.userMemory.findMany.mockResolvedValue([]);
    store.nearestSimilarity.mockResolvedValue({ id: 'other', similarity: 0.9 });
    llm.extractMemoryOperations.mockResolvedValue(
      JSON.stringify({
        operations: [
          {
            action: 'add',
            content: 'Usa NestJS no trabalho',
            category: 'profile',
          },
        ],
      }),
    );

    service.schedule({
      userId: 'user-1',
      conversationId: 'conv-1',
      userMessage: 'Eu uso NestJS no trabalho todos os dias',
    });
    await service.whenIdle('user-1');
    expect(store.insert).not.toHaveBeenCalled();
  });

  it('updates content and deletes the target when update collides', async () => {
    const { service, store, prisma, llm } = setup();
    store.findCandidates.mockResolvedValue([
      {
        id: 'mem-1',
        content: 'Usa Java',
        category: 'profile',
        sourceConversationId: null,
        createdAt: new Date(),
        updatedAt: new Date(),
        similarity: 0.8,
      },
    ]);
    llm.extractMemoryOperations.mockResolvedValue(
      JSON.stringify({
        operations: [
          {
            action: 'update',
            targetId: 'mem-1',
            content: 'Usa Go',
            category: 'profile',
          },
        ],
      }),
    );

    service.schedule({
      userId: 'user-1',
      conversationId: 'conv-1',
      userMessage: 'Na verdade agora eu uso Go no dia a dia',
    });
    await service.whenIdle('user-1');
    expect(store.updateContent).toHaveBeenCalledWith(
      'mem-1',
      expect.objectContaining({ content: 'Usa Go', category: 'profile' }),
    );

    store.updateContent.mockClear();
    store.nearestSimilarity.mockResolvedValue({
      id: 'mem-2',
      similarity: 0.95,
    });
    service.schedule({
      userId: 'user-1',
      conversationId: 'conv-1',
      userMessage: 'Agora uso exatamente o mesmo stack do outro fato',
    });
    await service.whenIdle('user-1');
    expect(store.updateContent).not.toHaveBeenCalled();
    expect(prisma.userMemory.deleteMany).toHaveBeenCalledWith({
      where: { id: 'mem-1', userId: 'user-1' },
    });
  });

  it('deletes with ownership filter', async () => {
    const { service, store, prisma, llm } = setup();
    store.findCandidates.mockResolvedValue([
      {
        id: 'mem-1',
        content: 'antigo',
        category: 'context',
        sourceConversationId: null,
        createdAt: new Date(),
        updatedAt: new Date(),
        similarity: 0.5,
      },
    ]);
    llm.extractMemoryOperations.mockResolvedValue(
      JSON.stringify({
        operations: [{ action: 'delete', targetId: 'mem-1' }],
      }),
    );

    service.schedule({
      userId: 'user-1',
      conversationId: 'conv-1',
      userMessage: 'Pode esquecer aquele fato antigo sobre mim',
    });
    await service.whenIdle('user-1');

    expect(prisma.userMemory.deleteMany).toHaveBeenCalledWith({
      where: { id: 'mem-1', userId: 'user-1' },
    });
  });

  it('skips add when the per-user limit is reached', async () => {
    const { service, store } = setup();
    store.count.mockResolvedValue(100);

    service.schedule({
      userId: 'user-1',
      conversationId: 'conv-1',
      userMessage: longMessage,
    });
    await service.whenIdle('user-1');

    expect(store.insert).not.toHaveBeenCalled();
  });

  it('runs only the latest pending turn after the current one', async () => {
    const { service, llm, store } = setup();
    let resolveFirst!: () => void;
    const firstGate = new Promise<void>((resolve) => {
      resolveFirst = resolve;
    });

    llm.extractMemoryOperations
      .mockImplementationOnce(async () => {
        await firstGate;
        return JSON.stringify({
          operations: [
            {
              action: 'add',
              content: 'Primeiro fato',
              category: 'context',
            },
          ],
        });
      })
      .mockResolvedValueOnce(
        JSON.stringify({
          operations: [
            {
              action: 'add',
              content: 'Segundo fato',
              category: 'context',
            },
          ],
        }),
      );

    service.schedule({
      userId: 'user-1',
      conversationId: 'conv-1',
      userMessage: 'mensagem longa o suficiente um',
    });
    service.schedule({
      userId: 'user-1',
      conversationId: 'conv-1',
      userMessage: 'mensagem longa o suficiente dois',
    });
    service.schedule({
      userId: 'user-1',
      conversationId: 'conv-1',
      userMessage: 'mensagem longa o suficiente tres',
    });

    resolveFirst();
    await service.whenIdle('user-1');

    expect(llm.extractMemoryOperations).toHaveBeenCalledTimes(2);
    expect(llm.extractMemoryOperations).toHaveBeenNthCalledWith(
      2,
      expect.any(Array),
      expect.stringContaining('tres'),
    );
    expect(store.insert).toHaveBeenCalledTimes(2);
  });

  it('swallows LLM failures without rejecting', async () => {
    const { service, llm, store } = setup();
    llm.extractMemoryOperations.mockRejectedValue(new Error('boom'));

    service.schedule({
      userId: 'user-1',
      conversationId: 'conv-1',
      userMessage: longMessage,
    });
    await expect(service.whenIdle('user-1')).resolves.toBeUndefined();
    expect(store.insert).not.toHaveBeenCalled();
  });
});
