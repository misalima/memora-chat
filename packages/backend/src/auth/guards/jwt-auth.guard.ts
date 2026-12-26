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

  handleRequest<TUser>(err: unknown, user: TUser | null | undefined): TUser {
    if (err || user == null) {
      throw err instanceof Error
        ? err
        : new UnauthorizedException('Credenciais inválidas');
    }
    return user;
  }
}
