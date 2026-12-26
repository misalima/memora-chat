import { PrismaService } from 'src/prisma/prisma.service';
import { EmbeddingService } from './services/embedding.service';
import { LongTermMemoryService } from './services/long-term-memory.service';
import { RollingSummaryService } from './services/rolling-summary.service';
import { ShortTermMemoryService } from './services/short-term-memory.service';
import { VectorStoreService } from './services/vector-store.service';
import { UserMemoryService } from './user-memory/user-memory.service';
import { MemoryService } from './memory.service';

function setup(
  isMock = false,
  preferences: {
    memoryEnabled?: boolean;
    customInstructions?: string | null;
  } = {},
) {
  const shortTerm = {
    getRecentMessages: jest.fn().mockResolvedValue([{ id: 'm1' }]),
  };
  const longTerm = {
    retrieveRelevantContext: jest.fn().mockResolvedValue([{ messageId: 'r1' }]),
  };
  const rolling = {
    checkAndSummarize: jest.fn().mockResolvedValue(undefined),
    getLatestSummary: jest.fn().mockResolvedValue('resumo'),
  };
  const embedding = {
    isMock,
    generateEmbedding: jest.fn().mockResolvedValue([0.1, 0.2]),
  };
  const vectorStore = {};
  const userMemory = {
    retrieveForPrompt: jest.fn().mockResolvedValue([{ id: 'um-1' }]),
  };
  const prisma = {
    user: {
      findUnique: jest.fn().mockResolvedValue({
        memoryEnabled: preferences.memoryEnabled ?? true,
        customInstructions: preferences.customInstructions ?? null,
      }),
    },
  };

  const service = new MemoryService(
    shortTerm as unknown as ShortTermMemoryService,
    longTerm as unknown as LongTermMemoryService,
    rolling as unknown as RollingSummaryService,
    embedding as unknown as EmbeddingService,
    vectorStore as unknown as VectorStoreService,
    userMemory as unknown as UserMemoryService,
    prisma as unknown as PrismaService,
  );

  return {
    service,
    shortTerm,
    longTerm,
    rolling,
    embedding,
    userMemory,
    prisma,
  };
}

describe('MemoryService.buildContext', () => {
  it('generates the query embedding once and runs four retrievals', async () => {
    const { service, embedding, shortTerm, longTerm, userMemory } = setup();

    const context = await service.buildContext(
      'user-1',
      'conv-1',
      'pergunta',
      'msg-1',
    );

    expect(embedding.generateEmbedding).toHaveBeenCalledTimes(1);
    expect(embedding.generateEmbedding).toHaveBeenCalledWith('pergunta');
    expect(shortTerm.getRecentMessages).toHaveBeenCalledWith('conv-1', 'msg-1');
    expect(longTerm.retrieveRelevantContext).toHaveBeenCalledWith(
      'conv-1',
      [0.1, 0.2],
      'msg-1',
    );
    expect(userMemory.retrieveForPrompt).toHaveBeenCalledWith(
      'user-1',
      [0.1, 0.2],
    );
    expect(context.userMemories).toEqual([{ id: 'um-1' }]);
    expect(context.customInstructions).toBeNull();
  });

  it('skips embedding generation in mock mode', async () => {
    const { service, embedding, longTerm, userMemory } = setup(true);

    await service.buildContext('user-1', 'conv-1', 'pergunta');

    expect(embedding.generateEmbedding).not.toHaveBeenCalled();
    expect(longTerm.retrieveRelevantContext).toHaveBeenCalledWith(
      'conv-1',
      null,
      undefined,
    );
    expect(userMemory.retrieveForPrompt).toHaveBeenCalledWith('user-1', null);
  });

  it('skips user memory retrieval when memoryEnabled is false', async () => {
    const { service, userMemory } = setup(false, {
      memoryEnabled: false,
      customInstructions: 'Respostas curtas.',
    });

    const context = await service.buildContext('user-1', 'conv-1', 'pergunta');

    expect(userMemory.retrieveForPrompt).not.toHaveBeenCalled();
    expect(context.userMemories).toEqual([]);
    expect(context.customInstructions).toBe('Respostas curtas.');
  });
});
