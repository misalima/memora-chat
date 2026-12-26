import { UnauthorizedException } from '@nestjs/common';
import { JwtAuthGuard } from './jwt-auth.guard';

describe('JwtAuthGuard', () => {
  const guard = new JwtAuthGuard();

  it('returns the authenticated user', () => {
    const user = { userId: 'user-1' };
    expect(guard.handleRequest(null, user)).toBe(user);
  });

  it('rejects a missing token', () => {
    expect(() => guard.handleRequest(null, false)).toThrow(
      UnauthorizedException,
    );
  });

  it('rejects an expired or invalid token', () => {
    expect(() => guard.handleRequest(null, null)).toThrow(
      UnauthorizedException,
    );
  });

  it('rethrows strategy errors', () => {
    const error = new UnauthorizedException('Usuário não encontrado');
    expect(() => guard.handleRequest(error, false)).toThrow(error);
  });
});
