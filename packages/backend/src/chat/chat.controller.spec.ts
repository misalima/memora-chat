import { ChatController } from './chat.controller';
import { ChatService } from './chat.service';
import type { Response } from 'express';

describe('ChatController', () => {
  it('writes the stream as server-sent events', async () => {
    async function* stream() {
      await Promise.resolve();
      yield {
        event: 'conversationReady',
        data: { conversationId: 'conv-1', userMessageId: 'user-msg' },
      };
      yield { event: 'token', data: { t: 'olá' } };
      yield {
        event: 'done',
        data: { id: 'assistant-msg', content: 'olá', conversationId: 'conv-1' },
      };
    }
    const chat = {
      streamMessage: jest.fn().mockReturnValue(stream()),
    };
    const controller = new ChatController(chat as unknown as ChatService);
    const chunks: string[] = [];
    const res = {
      setHeader: jest.fn(),
      flushHeaders: jest.fn(),
      write: (chunk: string) => {
        chunks.push(chunk);
        return true;
      },
      end: jest.fn(),
    };

    await controller.streamMessage(
      { user: { userId: 'user-1' } },
      { content: 'oi' },
      res as unknown as Response,
    );

    expect(chat.streamMessage).toHaveBeenCalledWith('user-1', {
      content: 'oi',
    });
    expect(res.setHeader).toHaveBeenCalledWith(
      'Content-Type',
      'text/event-stream; charset=utf-8',
    );
    expect(chunks.join('')).toBe(
      [
        'event: conversationReady',
        'data: {"conversationId":"conv-1","userMessageId":"user-msg"}',
        '',
        'event: token',
        'data: {"t":"olá"}',
        '',
        'event: done',
        'data: {"id":"assistant-msg","content":"olá","conversationId":"conv-1"}',
        '',
        '',
      ].join('\n'),
    );
    expect(res.end).toHaveBeenCalled();
  });
});
