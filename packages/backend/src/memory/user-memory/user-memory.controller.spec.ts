import { UserMemoryController } from './user-memory.controller';
import { UserMemoryService } from './user-memory.service';

describe('UserMemoryController', () => {
  const service = {
    listForUser: jest.fn().mockResolvedValue({ memories: [], total: 0 }),
    updateForUser: jest.fn().mockResolvedValue({ id: 'mem-1' }),
    deleteForUser: jest.fn().mockResolvedValue({ ok: true }),
    clearForUser: jest.fn().mockResolvedValue({ ok: true, deleted: 2 }),
  };
  const controller = new UserMemoryController(
    service as unknown as UserMemoryService,
  );
  const req = { user: { userId: 'user-1' } };

  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('lists memories for the authenticated user', async () => {
    await controller.list(req);
    expect(service.listForUser).toHaveBeenCalledWith('user-1');
  });

  it('updates a memory for the authenticated user', async () => {
    await controller.update(req, 'mem-1', { content: 'novo' });
    expect(service.updateForUser).toHaveBeenCalledWith('user-1', 'mem-1', {
      content: 'novo',
    });
  });

  it('deletes one memory for the authenticated user', async () => {
    await controller.deleteOne(req, 'mem-1');
    expect(service.deleteForUser).toHaveBeenCalledWith('user-1', 'mem-1');
  });

  it('clears all memories for the authenticated user', async () => {
    await controller.clear(req);
    expect(service.clearForUser).toHaveBeenCalledWith('user-1');
  });
});
