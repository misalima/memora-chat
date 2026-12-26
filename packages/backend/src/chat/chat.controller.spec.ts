import { ChatController } from './chat.controller';
import { ChatService } from './chat.service';
import { InferenceError } from 'src/llm/inference';
import type { Response } from 'express';

function mockResponse() {
  const chunks: string[] = [];
  const res = {
    setHeader: jest.fn(),
    flushHeaders: jest.fn(),
    write: (chunk: string) => {
      chunks.push(chunk);
      return true;
    },
    end: jest.fn(),
    on: jest.fn(),
    writableEnded: false,
  };
  return { res, chunks };
}

describe('ChatController', () => {
  it('writes the stream as server-sent events', async () => {
    async function* stream() {
      await Promise.resolve();
      yield {
        event: 'conversationReady',
        data: { conversationId: 'conv-1', userMessageId: 'user-msg' },
      };
      yield {
        event: 'memory',
        data: {
          conversationId: 'conv-1',
          userMessageId: 'user-msg',
          shortTermCount: 2,
          summaryUsed: false,
          summaryPreview: null,
          excerpts: [],
        },
      };
      yield { event: 'token', data: { t: 'olá' } };
      yield {
        event: 'done',
        data: { id: 'assistant-msg', content: 'olá', conversationId: 'conv-1' },
      };
      yield {
        event: 'titleUpdated',
        data: { conversationId: 'conv-1', title: 'Gatos' },
      };
    }
    const chat = {
      streamMessage: jest.fn().mockReturnValue(stream()),
    };
    const controller = new ChatController(chat as unknown as ChatService);
    const { res, chunks } = mockResponse();

    await controller.streamMessage(
      { user: { userId: 'user-1' } },
      { content: 'oi' },
      res as unknown as Response,
    );

    expect(chat.streamMessage).toHaveBeenCalledWith(
      'user-1',
      { content: 'oi' },
      expect.any(AbortSignal),
    );
    expect(res.setHeader).toHaveBeenCalledWith(
      'Content-Type',
      'text/event-stream; charset=utf-8',
    );
    expect(chunks.join('')).toBe(
      [
        'event: conversationReady',
        'data: {"conversationId":"conv-1","userMessageId":"user-msg"}',
        '',
        'event: memory',
        'data: {"conversationId":"conv-1","userMessageId":"user-msg","shortTermCount":2,"summaryUsed":false,"summaryPreview":null,"excerpts":[]}',
        '',
        'event: token',
        'data: {"t":"olá"}',
        '',
        'event: done',
        'data: {"id":"assistant-msg","content":"olá","conversationId":"conv-1"}',
        '',
        'event: titleUpdated',
        'data: {"conversationId":"conv-1","title":"Gatos"}',
        '',
        '',
      ].join('\n'),
    );
    expect(res.end).toHaveBeenCalled();
  });

  it('writes a typed error event from the stream', async () => {
    async function* stream() {
      await Promise.resolve();
      yield {
        event: 'error',
        data: {
          code: 'timeout',
          message:
            'A IA está demorando para responder. Tente novamente em alguns instantes.',
        },
      };
    }
    const chat = {
      streamMessage: jest.fn().mockReturnValue(stream()),
    };
    const controller = new ChatController(chat as unknown as ChatService);
    const { res, chunks } = mockResponse();

    await controller.streamMessage(
      { user: { userId: 'user-1' } },
      { content: 'oi' },
      res as unknown as Response,
    );

    expect(chunks.join('')).toContain('event: error');
    expect(chunks.join('')).toContain('"code":"timeout"');
  });

  it('hides provider error bodies from the client', async () => {
    const chat = {
      streamMessage: jest.fn().mockImplementation(() => {
        throw new InferenceError(500, 'secret provider body');
      }),
    };
    const controller = new ChatController(chat as unknown as ChatService);
    const { res, chunks } = mockResponse();

    await controller.streamMessage(
      { user: { userId: 'user-1' } },
      { content: 'oi' },
      res as unknown as Response,
    );

    const payload = chunks.join('');
    expect(payload).toContain('event: error');
    expect(payload).toContain('"code":"internal"');
    expect(payload).toContain(
      'Não foi possível gerar a resposta. Tente novamente.',
    );
    expect(payload).not.toContain('secret provider body');
  });
});
