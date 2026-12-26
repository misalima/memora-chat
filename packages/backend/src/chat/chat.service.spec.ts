import { NotFoundException, ServiceUnavailableException } from '@nestjs/common';
import { ChatService } from './chat.service';
import { PrismaService } from 'src/prisma/prisma.service';
import { LlmService } from 'src/llm/llm.service';
import { MemoryService } from 'src/memory/memory.service';
import { LlmError, LLM_ERROR_MESSAGES } from 'src/llm/llm-error';
import { StreamAbortedError } from 'src/llm/inference';

const context = {
  summary: null,
  relevantMessages: [],
  recentMessages: [],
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
  };
  const service = new ChatService(
    prisma as unknown as PrismaService,
    llm as unknown as LlmService,
    memory as unknown as MemoryService,
  );
  return { service, prisma, llm, memory };
}

describe('ChatService', () => {
  it('creates a conversation, answers, and titles the first exchange', async () => {
    const { service, prisma, llm, memory } = setup();

    const reply = await service.sendMessage('user-1', { content: 'oi' });

    expect(prisma.conversation.create).toHaveBeenCalledWith({
      data: { title: 'Nova conversa', userId: 'user-1' },
    });
    expect(memory.buildContext).toHaveBeenCalledWith(
      'conv-1',
      'oi',
      'user-msg',
    );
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
      'token',
      'token',
      'done',
      'titleUpdated',
    ]);
    expect(events[1]).toEqual({ event: 'token', data: { t: 'olá' } });
    expect(events[3].data).toMatchObject({
      content: 'olá mundo',
      conversationId: 'conv-1',
    });
    expect(events[3].data).not.toHaveProperty('title');
    expect(events[4]).toEqual({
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
      'error',
    ]);
    expect(events[1].data).toEqual({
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
      'token',
      'done',
      'titleUpdated',
    ]);
    expect(events[2].data).toMatchObject({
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
});
