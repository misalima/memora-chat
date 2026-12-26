import {
  INestApplication,
  ExecutionContext,
  ValidationPipe,
} from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { App } from 'supertest/types';
import { ChatController } from '../src/chat/chat.controller';
import { ChatService } from '../src/chat/chat.service';
import { JwtAuthGuard } from '../src/auth/guards/jwt-auth.guard';

describe('Chat (e2e)', () => {
  let app: INestApplication<App>;
  const chat = {
    sendMessage: jest.fn().mockResolvedValue({
      id: 'assistant-msg',
      content: 'olá',
      conversationId: 'conv-1',
      createdAt: '2026-01-01T00:00:00.000Z',
    }),
    streamMessage: jest.fn(async function* () {
      await Promise.resolve();
      yield { event: 'token', data: { t: 'olá' } };
      yield {
        event: 'done',
        data: { id: 'assistant-msg', content: 'olá', conversationId: 'conv-1' },
      };
    }),
    getConversationMessages: jest.fn().mockResolvedValue({
      conversation: { id: 'conv-1', title: 'Gatos' },
      messages: [
        {
          id: 'm1',
          role: 'user',
          content: 'oi',
          createdAt: '2026-01-01T00:00:00.000Z',
        },
      ],
      nextCursor: null,
      hasMore: false,
    }),
  };

  beforeEach(async () => {
    const moduleFixture = await Test.createTestingModule({
      controllers: [ChatController],
      providers: [{ provide: ChatService, useValue: chat }],
    })
      .overrideGuard(JwtAuthGuard)
      .useValue({
        canActivate: (context: ExecutionContext) => {
          const req = context.switchToHttp().getRequest<{ user?: unknown }>();
          req.user = { userId: 'user-1' };
          return true;
        },
      })
      .compile();

    app = moduleFixture.createNestApplication();
    app.useGlobalPipes(
      new ValidationPipe({
        whitelist: true,
        forbidNonWhitelisted: true,
        transform: true,
      }),
    );
    await app.init();
  });

  afterEach(async () => {
    await app.close();
    jest.clearAllMocks();
  });

  it('POST /chat/send returns the assistant reply', () => {
    return request(app.getHttpServer())
      .post('/chat/send')
      .send({ content: 'oi' })
      .expect(201)
      .expect({
        id: 'assistant-msg',
        content: 'olá',
        conversationId: 'conv-1',
        createdAt: '2026-01-01T00:00:00.000Z',
      });
  });

  it('POST /chat/send/stream emits SSE events', async () => {
    const response = await request(app.getHttpServer())
      .post('/chat/send/stream')
      .send({ content: 'oi' })
      .expect(201);

    expect(response.text).toContain('event: token');
    expect(response.text).toContain('data: {"t":"olá"}');
    expect(response.text).toContain('event: done');
    expect(chat.streamMessage).toHaveBeenCalledWith(
      'user-1',
      { content: 'oi' },
      expect.any(AbortSignal),
    );
  });

  it('rejects empty, whitespace-only, and oversized messages', async () => {
    await request(app.getHttpServer())
      .post('/chat/send')
      .send({ content: '' })
      .expect(400);

    await request(app.getHttpServer())
      .post('/chat/send')
      .send({ content: '   ' })
      .expect(400);

    await request(app.getHttpServer())
      .post('/chat/send')
      .send({ content: 'a'.repeat(4001) })
      .expect(400);

    expect(chat.sendMessage).not.toHaveBeenCalled();
  });

  it('GET /chat/conversations/:id/messages forwards limit and cursor', async () => {
    await request(app.getHttpServer())
      .get('/chat/conversations/conv-1/messages')
      .query({ limit: 20, cursor: 'abc123' })
      .expect(200)
      .expect({
        conversation: { id: 'conv-1', title: 'Gatos' },
        messages: [
          {
            id: 'm1',
            role: 'user',
            content: 'oi',
            createdAt: '2026-01-01T00:00:00.000Z',
          },
        ],
        nextCursor: null,
        hasMore: false,
      });

    expect(chat.getConversationMessages).toHaveBeenCalledWith(
      'user-1',
      'conv-1',
      { limit: 20, cursor: 'abc123' },
    );
  });

  it('rejects an out-of-range messages limit', async () => {
    await request(app.getHttpServer())
      .get('/chat/conversations/conv-1/messages')
      .query({ limit: 0 })
      .expect(400);

    await request(app.getHttpServer())
      .get('/chat/conversations/conv-1/messages')
      .query({ limit: 101 })
      .expect(400);

    expect(chat.getConversationMessages).not.toHaveBeenCalled();
  });
});
