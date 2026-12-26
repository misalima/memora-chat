import { ConflictException, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcrypt';
import { AuthService } from './auth.service';
import { PrismaService } from '../prisma/prisma.service';

function setup() {
  const prisma = {
    user: {
      findUnique: jest.fn(),
      create: jest.fn(),
    },
  };
  const jwt = { sign: jest.fn().mockReturnValue('token') };
  const service = new AuthService(
    prisma as unknown as PrismaService,
    jwt as unknown as JwtService,
  );
  return { service, prisma, jwt };
}

describe('AuthService', () => {
  it('rejects a duplicate email', async () => {
    const { service, prisma } = setup();
    prisma.user.findUnique.mockResolvedValue({ id: 'user-1' });

    await expect(
      service.register({
        email: 'a@b.com',
        password: 'secret1',
        firstName: 'Ana',
        lastName: 'Lima',
      }),
    ).rejects.toBeInstanceOf(ConflictException);
    expect(prisma.user.create).not.toHaveBeenCalled();
  });

  it('returns a token when the password matches and omits the hash', async () => {
    const { service, prisma } = setup();
    prisma.user.findUnique.mockResolvedValue({
      id: 'user-1',
      email: 'a@b.com',
      password: await bcrypt.hash('secret1', 4),
      firstName: 'Ana',
      lastName: 'Lima',
      memoryEnabled: true,
      customInstructions: null,
      createdAt: new Date('2026-01-01T00:00:00.000Z'),
    });

    const result = await service.login({
      email: 'a@b.com',
      password: 'secret1',
    });

    expect(result.token).toBe('token');
    expect(result.user).not.toHaveProperty('password');
    expect(result.user).toMatchObject({
      id: 'user-1',
      email: 'a@b.com',
      memoryEnabled: true,
      customInstructions: null,
    });
  });

  it('rejects a wrong password', async () => {
    const { service, prisma, jwt } = setup();
    prisma.user.findUnique.mockResolvedValue({
      id: 'user-1',
      email: 'a@b.com',
      password: await bcrypt.hash('secret1', 4),
    });

    await expect(
      service.login({ email: 'a@b.com', password: 'nope' }),
    ).rejects.toBeInstanceOf(UnauthorizedException);
    expect(jwt.sign).not.toHaveBeenCalled();
  });
});
