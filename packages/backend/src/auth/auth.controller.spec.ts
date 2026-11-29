import { AuthController } from './auth.controller';
import { AuthService } from './auth.service';

describe('AuthController', () => {
  it('passes the profile id from the authenticated request', async () => {
    const auth = {
      getProfile: jest.fn().mockResolvedValue({ id: 'user-1' }),
    };
    const controller = new AuthController(auth as unknown as AuthService);

    await expect(
      controller.getProfile({ user: { userId: 'user-1' } }),
    ).resolves.toEqual({ id: 'user-1' });
    expect(auth.getProfile).toHaveBeenCalledWith('user-1');
  });
});
