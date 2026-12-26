import {
  BadRequestException,
  NotFoundException,
  ServiceUnavailableException,
} from '@nestjs/common';
import { ChatService } from './chat.service';
import { PrismaService } from 'src/prisma/prisma.service';
import { LlmService } from 'src/llm/llm.service';
import { MemoryService } from 'src/memory/memory.service';
import { UserMemoryExtractionService } from 'src/memory/user-memory/user-memory-extraction.service';
import { LlmError, LLM_ERROR_MESSAGES } from 'src/llm/llm-error';
import { StreamAbortedError } from 'src/llm/inference';
import { encodeMessageCursor } from './message-cursor';

const context = {
  summary: null,
  relevantMessages: [],
  recentMessages: [],
  userMemories: [],
  customInstructions: null,
};

function setup() {
  const prisma = {
    conversation: {
      create: jest.fn().mockResolvedValue({ id: 'conv-1' }),
      findFirst: jest.fn(),
      update: jest.fn().mockResolvedValue({}),
    },
    message: {
      create: jest
        .fn()
        .mockResolvedValueOnce({ id: 'user-msg' })
        .mockResolvedValueOnce({
          id: 'assistant-msg',
          createdAt: new Date('2026-01-01T00:00:00.000Z'),
        }),
      count: jest.fn().mockResolvedValue(2),
      findMany: jest.fn().mockResolvedValue([]),
    },
  };
  const llm = {
    generateResponse: jest.fn().mockResolvedValue('resposta'),
    streamResponse: jest.fn(),
    generateTitle: jest.fn().mockResolvedValue('Gatos'),
  };
  const memory = {
    buildContext: jest.fn().mockResolvedValue(context),
    persistMessage: jest.fn().mockResolvedValue(undefined),
    isMemoryEnabled: jest.fn().mockResolvedValue(true),
  };
  const extraction = {
    schedule: jest.fn(),
  };
  const service = new ChatService(
    prisma as unknown as PrismaService,
    llm as unknown as LlmService,
    memory as unknown as MemoryService,
    extraction as unknown as UserMemoryExtractionService,
  );
  return { service, prisma, llm, memory, extraction };
}

describe('ChatService', () => {
  it('creates a conversation, answers, and titles the first exchange', async () => {
    const { service, prisma, llm, memory, extraction } = setup();

    const reply = await service.sendMessage('user-1', { content: 'oi' });

    expect(prisma.conversation.create).toHaveBeenCalledWith({
      data: { title: 'Nova conversa', userId: 'user-1' },
    });
    expect(memory.buildContext).toHaveBeenCalledWith(
      'user-1',
      'conv-1',
      'oi',
      'user-msg',
    );
    await Promise.resolve();
    expect(memory.isMemoryEnabled).toHaveBeenCalledWith('user-1');
    expect(extraction.schedule).toHaveBeenCalledWith({
      userId: 'user-1',
      conversationId: 'conv-1',
      userMessage: 'oi',
    });
    expect(llm.generateResponse).toHaveBeenCalledWith('oi', context);
    expect(memory.persistMessage).toHaveBeenCalledWith('user-msg', 'oi');
    expect(memory.persistMessage).toHaveBeenCalledWith(
      'assistant-msg',
      'resposta',
    );
    expect(reply).toMatchObject({
      id: 'assistant-msg',
      content: 'resposta',
      conversationId: 'conv-1',
    });
    expect(reply).not.toHaveProperty('title');

    await Promise.resolve();
    expect(llm.generateTitle).toHaveBeenCalledWith('oi', 'resposta');
  });

  it('rejects a conversation that is missing or belongs to someone else', async () => {
    const { service, prisma, llm } = setup();
    prisma.conversation.findFirst.mockResolvedValue(null);

    await expect(
      service.sendMessage('user-1', {
        content: 'oi',
        conversationId: 'other',
      }),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(llm.generateResponse).not.toHaveBeenCalled();
  });

  it('does not save an assistant message when generateResponse fails', async () => {
    const { service, prisma, llm } = setup();
    llm.generateResponse.mockRejectedValue(
      new LlmError('provider_error', LLM_ERROR_MESSAGES.provider_error),
    );

    await expect(
      service.sendMessage('user-1', { content: 'oi' }),
    ).rejects.toBeInstanceOf(ServiceUnavailableException);
    expect(prisma.message.create).toHaveBeenCalledTimes(1);
  });

  it('emits memory metadata right after conversationReady', async () => {
    const { service, llm, memory } = setup();
    memory.buildContext.mockResolvedValue({
      summary: 'O usuário falou de gatos.',
      recentMessages: [
        { id: 'm1', role: 'user', content: 'oi' },
        { id: 'm2', role: 'assistant', content: 'olá' },
      ],
      relevantMessages: [
        {
          messageId: 'old-1',
          role: 'user',
          content: 'gosto de felinos',
          similarity: 0.8424,
          createdAt: new Date('2026-12-20T18:03:11.000Z'),
        },
      ],
      userMemories: [
        {
          id: 'um-1',
          content: 'Trabalha com NestJS',
          category: 'profile',
          updatedAt: new Date('2026-12-20T18:00:00.000Z'),
        },
      ],
    });
    llm.streamResponse.mockImplementation(async function* () {
      await Promise.resolve();
      yield 'olá';
    });

    const events: { event: string; data: Record<string, unknown> }[] = [];
    for await (const event of service.streamMessage('user-1', {
      content: 'oi',
    })) {
      events.push(event);
    }

    expect(events[0].event).toBe('conversationReady');
    expect(events[1]).toEqual({
      event: 'memory',
      data: {
        conversationId: 'conv-1',
        userMessageId: 'user-msg',
        shortTermCount: 2,
        summaryUsed: true,
        summaryPreview: 'O usuário falou de gatos.',
        excerpts: [
          {
            id: 'old-1',
            role: 'user',
            snippet: 'gosto de felinos',
            similarity: 0.842,
            createdAt: '2026-12-20T18:03:11.000Z',
          },
        ],
        userMemories: [
          {
            id: 'um-1',
            content: 'Trabalha com NestJS',
            category: 'profile',
          },
        ],
      },
    });
    expect(events[2].event).toBe('token');
  });

  it('schedules user memory extraction after a complete stream', async () => {
    const { service, llm, extraction, memory } = setup();
    llm.streamResponse.mockImplementation(async function* () {
      await Promise.resolve();
      yield 'olá';
    });

    for await (const event of service.streamMessage('user-1', {
      content: 'mensagem longa o suficiente',
    })) {
      void event;
    }

    await Promise.resolve();
    expect(memory.isMemoryEnabled).toHaveBeenCalledWith('user-1');
    expect(extraction.schedule).toHaveBeenCalledWith({
      userId: 'user-1',
      conversationId: 'conv-1',
      userMessage: 'mensagem longa o suficiente',
    });
  });

  it('skips user memory extraction when memoryEnabled is false', async () => {
    const { service, llm, extraction, memory } = setup();
    memory.isMemoryEnabled.mockResolvedValue(false);
    llm.streamResponse.mockImplementation(async function* () {
      await Promise.resolve();
      yield 'olá';
    });

    for await (const event of service.streamMessage('user-1', {
      content: 'mensagem longa o suficiente',
    })) {
      void event;
    }

    await Promise.resolve();
    expect(memory.isMemoryEnabled).toHaveBeenCalledWith('user-1');
    expect(extraction.schedule).not.toHaveBeenCalled();
  });

  it('does not schedule extraction for partial stream replies', async () => {
    const { service, llm, extraction } = setup();
    llm.streamResponse.mockImplementation(async function* () {
      await Promise.resolve();
      yield 'olá';
      throw new LlmError('provider_error', LLM_ERROR_MESSAGES.provider_error);
    });

    for await (const event of service.streamMessage('user-1', {
      content: 'mensagem longa o suficiente',
    })) {
      void event;
    }

    expect(extraction.schedule).not.toHaveBeenCalled();
  });

  it('streams tokens and finishes with the same saved reply', async () => {
    const { service, llm } = setup();
    llm.streamResponse.mockImplementation(async function* () {
      await Promise.resolve();
      yield 'olá';
      yield ' mundo';
    });

    const events: { event: string; data: Record<string, unknown> }[] = [];
    for await (const event of service.streamMessage('user-1', {
      content: 'oi',
    })) {
      events.push(event);
    }

    expect(events.map((event) => event.event)).toEqual([
      'conversationReady',
      'memory',
      'token',
      'token',
      'done',
      'titleUpdated',
    ]);
    expect(events[2]).toEqual({ event: 'token', data: { t: 'olá' } });
    expect(events[4].data).toMatchObject({
      content: 'olá mundo',
      conversationId: 'conv-1',
    });
    expect(events[4].data).not.toHaveProperty('title');
    expect(events[5]).toEqual({
      event: 'titleUpdated',
      data: { conversationId: 'conv-1', title: 'Gatos' },
    });
    expect(llm.generateResponse).not.toHaveBeenCalled();
  });

  it('does not emit titleUpdated when this is not the first exchange', async () => {
    const { service, prisma, llm } = setup();
    prisma.message.count.mockResolvedValue(4);
    llm.streamResponse.mockImplementation(async function* () {
      await Promise.resolve();
      yield 'olá';
    });

    const events: { event: string }[] = [];
    for await (const event of service.streamMessage('user-1', {
      content: 'oi',
    })) {
      events.push(event);
    }

    expect(events.map((event) => event.event)).toEqual([
      'conversationReady',
      'memory',
      'token',
      'done',
    ]);
    expect(llm.generateTitle).not.toHaveBeenCalled();
  });

  it('yields a timeout error when the stream fails before any token', async () => {
    const { service, prisma, llm } = setup();
    llm.streamResponse.mockReturnValue({
      [Symbol.asyncIterator]() {
        return {
          next: (): Promise<IteratorResult<string>> =>
            Promise.reject(new LlmError('timeout', LLM_ERROR_MESSAGES.timeout)),
        };
      },
    });

    const events: { event: string; data: Record<string, unknown> }[] = [];
    for await (const event of service.streamMessage('user-1', {
      content: 'oi',
    })) {
      events.push(event);
    }

    expect(events.map((event) => event.event)).toEqual([
      'conversationReady',
      'memory',
      'error',
    ]);
    expect(events[2].data).toEqual({
      code: 'timeout',
      message: LLM_ERROR_MESSAGES.timeout,
    });
    expect(prisma.message.create).toHaveBeenCalledTimes(1);
  });

  it('saves a partial reply when the stream fails after tokens', async () => {
    const { service, prisma, llm } = setup();
    llm.streamResponse.mockImplementation(async function* () {
      await Promise.resolve();
      yield 'olá';
      throw new LlmError('provider_error', LLM_ERROR_MESSAGES.provider_error);
    });

    const events: { event: string; data: Record<string, unknown> }[] = [];
    for await (const event of service.streamMessage('user-1', {
      content: 'oi',
    })) {
      events.push(event);
    }

    expect(events.map((event) => event.event)).toEqual([
      'conversationReady',
      'memory',
      'token',
      'done',
      'titleUpdated',
    ]);
    expect(events[3].data).toMatchObject({
      content: 'olá',
      partial: true,
    });
    expect(prisma.message.create).toHaveBeenCalledTimes(2);
    expect(prisma.message.create).toHaveBeenLastCalledWith({
      data: {
        conversationId: 'conv-1',
        userId: 'user-1',
        role: 'assistant',
        content: 'olá',
      },
    });
  });

  it('saves a partial reply when the stream is aborted after tokens', async () => {
    const { service, prisma, llm } = setup();
    llm.streamResponse.mockImplementation(async function* () {
      await Promise.resolve();
      yield 'olá';
      throw new StreamAbortedError();
    });

    const events: { event: string }[] = [];
    for await (const event of service.streamMessage('user-1', {
      content: 'oi',
    })) {
      events.push(event);
    }

    expect(events.map((event) => event.event)).toEqual([
      'conversationReady',
      'memory',
      'token',
    ]);
    expect(prisma.message.create).toHaveBeenCalledTimes(2);
    expect(prisma.message.create).toHaveBeenLastCalledWith({
      data: {
        conversationId: 'conv-1',
        userId: 'user-1',
        role: 'assistant',
        content: 'olá',
      },
    });
  });

  it('saves a partial reply when the generator is closed after tokens', async () => {
    const { service, prisma, llm } = setup();
    llm.streamResponse.mockImplementation(async function* () {
      await Promise.resolve();
      yield 'olá';
      yield ' mundo';
    });

    const abort = new AbortController();
    const stream = service.streamMessage(
      'user-1',
      { content: 'oi' },
      abort.signal,
    );

    await expect(stream.next()).resolves.toMatchObject({
      value: { event: 'conversationReady' },
    });
    await expect(stream.next()).resolves.toMatchObject({
      value: { event: 'memory' },
    });
    await expect(stream.next()).resolves.toMatchObject({
      value: { event: 'token', data: { t: 'olá' } },
    });

    abort.abort();
    await stream.return(undefined);

    expect(prisma.message.create).toHaveBeenCalledTimes(2);
    expect(prisma.message.create).toHaveBeenLastCalledWith({
      data: {
        conversationId: 'conv-1',
        userId: 'user-1',
        role: 'assistant',
        content: 'olá',
      },
    });
  });

  describe('getConversationMessages', () => {
    const conversation = {
      id: 'conv-1',
      userId: 'user-1',
      title: 'Gatos',
    };

    const makeMsg = (id: string, createdAt: string) => ({
      id,
      conversationId: 'conv-1',
      userId: 'user-1',
      role: 'user',
      content: id,
      createdAt: new Date(createdAt),
    });

    it('returns the latest page in chronological order with hasMore', async () => {
      const { service, prisma } = setup();
      prisma.conversation.findFirst.mockResolvedValue(conversation);
      // Newest-first from DB (limit+1 = 3 when limit=2)
      prisma.message.findMany.mockResolvedValue([
        makeMsg('m3', '2026-01-03T00:00:00.000Z'),
        makeMsg('m2', '2026-01-02T00:00:00.000Z'),
        makeMsg('m1', '2026-01-01T00:00:00.000Z'),
      ]);

      const result = await service.getConversationMessages('user-1', 'conv-1', {
        limit: 2,
      });

      expect(prisma.message.findMany).toHaveBeenCalledWith({
        where: { conversationId: 'conv-1' },
        orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
        take: 3,
      });
      expect(result.messages.map((m) => m.id)).toEqual(['m2', 'm3']);
      expect(result.hasMore).toBe(true);
      expect(result.nextCursor).toBe(
        encodeMessageCursor(new Date('2026-01-02T00:00:00.000Z'), 'm2'),
      );
      expect(result.conversation).toEqual(conversation);
    });

    it('returns a short conversation without a next cursor', async () => {
      const { service, prisma } = setup();
      prisma.conversation.findFirst.mockResolvedValue(conversation);
      prisma.message.findMany.mockResolvedValue([
        makeMsg('m2', '2026-01-02T00:00:00.000Z'),
        makeMsg('m1', '2026-01-01T00:00:00.000Z'),
      ]);

      const result = await service.getConversationMessages('user-1', 'conv-1', {
        limit: 40,
      });

      expect(result.messages.map((m) => m.id)).toEqual(['m1', 'm2']);
      expect(result.hasMore).toBe(false);
      expect(result.nextCursor).toBeNull();
    });

    it('applies a decoded cursor as a keyset filter', async () => {
      const { service, prisma } = setup();
      prisma.conversation.findFirst.mockResolvedValue(conversation);
      prisma.message.findMany.mockResolvedValue([
        makeMsg('m1', '2026-01-01T00:00:00.000Z'),
      ]);
      const cursor = encodeMessageCursor(
        new Date('2026-01-02T00:00:00.000Z'),
        'm2',
      );

      const result = await service.getConversationMessages('user-1', 'conv-1', {
        limit: 40,
        cursor,
      });

      expect(prisma.message.findMany).toHaveBeenCalledWith({
        where: {
          conversationId: 'conv-1',
          OR: [
            { createdAt: { lt: new Date('2026-01-02T00:00:00.000Z') } },
            {
              createdAt: new Date('2026-01-02T00:00:00.000Z'),
              id: { lt: 'm2' },
            },
          ],
        },
        orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
        take: 41,
      });
      expect(result.hasMore).toBe(false);
      expect(result.messages.map((m) => m.id)).toEqual(['m1']);
    });

    it('rejects an invalid cursor', async () => {
      const { service, prisma } = setup();
      prisma.conversation.findFirst.mockResolvedValue(conversation);

      await expect(
        service.getConversationMessages('user-1', 'conv-1', {
          cursor: 'not-a-cursor',
        }),
      ).rejects.toBeInstanceOf(BadRequestException);
      expect(prisma.message.findMany).not.toHaveBeenCalled();
    });

    it('rejects a conversation that is missing or belongs to someone else', async () => {
      const { service, prisma } = setup();
      prisma.conversation.findFirst.mockResolvedValue(null);

      await expect(
        service.getConversationMessages('user-1', 'missing'),
      ).rejects.toBeInstanceOf(NotFoundException);
      expect(prisma.message.findMany).not.toHaveBeenCalled();
    });
  });
});
