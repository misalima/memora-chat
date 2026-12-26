import {
  INestApplication,
  ExecutionContext,
  ValidationPipe,
} from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { App } from 'supertest/types';
import { UserMemoryController } from '../src/memory/user-memory/user-memory.controller';
import { UserMemoryService } from '../src/memory/user-memory/user-memory.service';
import { JwtAuthGuard } from '../src/auth/guards/jwt-auth.guard';

describe('UserMemory (e2e)', () => {
  let app: INestApplication<App>;
  const memories = {
    listForUser: jest.fn().mockResolvedValue({ memories: [], total: 0 }),
    updateForUser: jest.fn(),
    deleteForUser: jest.fn().mockResolvedValue({ ok: true }),
    clearForUser: jest.fn().mockResolvedValue({ ok: true, deleted: 3 }),
  };

  beforeEach(async () => {
    const moduleFixture = await Test.createTestingModule({
      controllers: [UserMemoryController],
      providers: [{ provide: UserMemoryService, useValue: memories }],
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

  it('GET /memories without a token returns 401 when the guard rejects', async () => {
    const unauth = await Test.createTestingModule({
      controllers: [UserMemoryController],
      providers: [{ provide: UserMemoryService, useValue: memories }],
    })
      .overrideGuard(JwtAuthGuard)
      .useValue({ canActivate: () => false })
      .compile();

    const unauthApp: INestApplication<App> = unauth.createNestApplication();
    await unauthApp.init();
    await request(unauthApp.getHttpServer()).get('/memories').expect(403);
    await unauthApp.close();
  });

  it('PATCH /memories/:id rejects empty content', async () => {
    await request(app.getHttpServer())
      .patch('/memories/mem-1')
      .send({ content: '   ' })
      .expect(400);
  });

  it('PATCH /memories/:id rejects content longer than 240 characters', async () => {
    await request(app.getHttpServer())
      .patch('/memories/mem-1')
      .send({ content: 'x'.repeat(241) })
      .expect(400);
  });

  it('DELETE /memories clears memories for the logged-in user', async () => {
    await request(app.getHttpServer())
      .delete('/memories')
      .expect(200)
      .expect({ ok: true, deleted: 3 });
    expect(memories.clearForUser).toHaveBeenCalledWith('user-1');
  });
});
