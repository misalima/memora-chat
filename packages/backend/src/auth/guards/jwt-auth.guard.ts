import {
  Injectable,
  ExecutionContext,
  UnauthorizedException,
} from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';

export interface AuthenticatedRequest {
  user: { userId: string };
}

@Injectable()
export class JwtAuthGuard extends AuthGuard('jwt') {
  canActivate(context: ExecutionContext) {
    return super.canActivate(context);
  }

  handleRequest<TUser>(
    err: unknown,
    user: TUser | false | null | undefined,
  ): TUser {
    // Passport reports a failed JWT as `false`, which `== null` would accept.
    if (err || !user) {
      throw err instanceof Error
        ? err
        : new UnauthorizedException('Credenciais inválidas');
    }
    return user;
  }
}
