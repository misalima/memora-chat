import { NotFoundException } from '@nestjs/common';
import { ChatService } from './chat.service';
import { PrismaService } from 'src/prisma/prisma.service';
import { LlmService } from 'src/llm/llm.service';
import { MemoryService } from 'src/memory/memory.service';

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
    expect(llm.generateTitle).toHaveBeenCalledWith('oi', 'resposta');
    expect(reply).toMatchObject({
      id: 'assistant-msg',
      content: 'resposta',
      conversationId: 'conv-1',
      title: 'Gatos',
    });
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
    ]);
    expect(events[1]).toEqual({ event: 'token', data: { t: 'olá' } });
    expect(events[3].data).toMatchObject({
      content: 'olá mundo',
      conversationId: 'conv-1',
      title: 'Gatos',
    });
    expect(llm.generateResponse).not.toHaveBeenCalled();
  });

  it('yields a timeout message when the stream fails before any token', async () => {
    const { service, llm } = setup();
    llm.streamResponse.mockReturnValue({
      [Symbol.asyncIterator]() {
        return {
          next: (): Promise<IteratorResult<string>> =>
            Promise.reject(new Error('TIMEOUT')),
        };
      },
    });

    const events: { event: string; data: Record<string, unknown> }[] = [];
    for await (const event of service.streamMessage('user-1', {
      content: 'oi',
    })) {
      events.push(event);
    }

    const tokens = events.filter((event) => event.event === 'token');
    expect(tokens).toEqual([
      {
        event: 'token',
        data: {
          t: 'A IA está demorando para responder. Tente novamente em alguns instantes.',
        },
      },
    ]);
    expect(events.at(-1)?.data).toMatchObject({
      content:
        'A IA está demorando para responder. Tente novamente em alguns instantes.',
    });
  });
});
