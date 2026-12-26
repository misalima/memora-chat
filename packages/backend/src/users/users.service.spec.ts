import { BadRequestException, UnauthorizedException } from '@nestjs/common';
import * as bcrypt from 'bcrypt';
import { PrismaService } from '../prisma/prisma.service';
import { UsersService } from './users.service';

function setup() {
  const prisma = {
    user: {
      findUnique: jest.fn(),
      update: jest.fn(),
    },
    conversation: {
      deleteMany: jest.fn(),
    },
  };
  const service = new UsersService(prisma as unknown as PrismaService);
  return { service, prisma };
}

describe('UsersService', () => {
  it('returns the profile without the password hash', async () => {
    const { service, prisma } = setup();
    prisma.user.findUnique.mockResolvedValue({
      id: 'user-1',
      email: 'a@b.com',
      firstName: 'Ana',
      lastName: 'Lima',
      memoryEnabled: true,
      customInstructions: null,
      createdAt: new Date('2026-01-01T00:00:00.000Z'),
    });

    await expect(service.getMe('user-1')).resolves.toMatchObject({
      id: 'user-1',
      email: 'a@b.com',
      memoryEnabled: true,
    });
  });

  it('updates profile fields and normalizes empty instructions to null', async () => {
    const { service, prisma } = setup();
    prisma.user.update.mockResolvedValue({
      id: 'user-1',
      email: 'a@b.com',
      firstName: 'Ana',
      lastName: 'Silva',
      memoryEnabled: false,
      customInstructions: null,
      createdAt: new Date('2026-01-01T00:00:00.000Z'),
    });

    await service.updateMe('user-1', {
      lastName: 'Silva',
      memoryEnabled: false,
      customInstructions: null,
    });

    expect(prisma.user.update).toHaveBeenCalledWith({
      where: { id: 'user-1' },
      data: {
        lastName: 'Silva',
        memoryEnabled: false,
        customInstructions: null,
      },
      select: {
        id: true,
        email: true,
        firstName: true,
        lastName: true,
        memoryEnabled: true,
        customInstructions: true,
        createdAt: true,
      },
    });
  });

  it('rejects an empty profile patch', async () => {
    const { service, prisma } = setup();

    await expect(service.updateMe('user-1', {})).rejects.toBeInstanceOf(
      BadRequestException,
    );
    expect(prisma.user.update).not.toHaveBeenCalled();
  });

  it('changes the password when the current one matches', async () => {
    const { service, prisma } = setup();
    prisma.user.findUnique.mockResolvedValue({
      id: 'user-1',
      password: await bcrypt.hash('antiga1', 4),
    });
    prisma.user.update.mockResolvedValue({});

    await expect(
      service.changePassword('user-1', {
        currentPassword: 'antiga1',
        newPassword: 'nova123',
      }),
    ).resolves.toEqual({ ok: true });
    expect(prisma.user.update).toHaveBeenCalledTimes(1);
    const [updateArg] = prisma.user.update.mock.calls[0] as [
      { where: { id: string }; data: { password: string } },
    ];
    expect(updateArg.where).toEqual({ id: 'user-1' });
    expect(updateArg.data.password).not.toBe('nova123');
    expect(await bcrypt.compare('nova123', updateArg.data.password)).toBe(true);
  });

  it('rejects a wrong current password with a friendly message', async () => {
    const { service, prisma } = setup();
    prisma.user.findUnique.mockResolvedValue({
      id: 'user-1',
      password: await bcrypt.hash('antiga1', 4),
    });

    await expect(
      service.changePassword('user-1', {
        currentPassword: 'errada',
        newPassword: 'nova123',
      }),
    ).rejects.toThrow('Senha atual incorreta');
    expect(prisma.user.update).not.toHaveBeenCalled();
  });

  it('deletes all conversations for the user', async () => {
    const { service, prisma } = setup();
    prisma.conversation.deleteMany.mockResolvedValue({ count: 3 });

    await expect(service.deleteAllConversations('user-1')).resolves.toEqual({
      deletedCount: 3,
    });
    expect(prisma.conversation.deleteMany).toHaveBeenCalledWith({
      where: { userId: 'user-1' },
    });
  });

  it('throws when the user is missing', async () => {
    const { service, prisma } = setup();
    prisma.user.findUnique.mockResolvedValue(null);

    await expect(service.getMe('missing')).rejects.toBeInstanceOf(
      UnauthorizedException,
    );
  });
});
