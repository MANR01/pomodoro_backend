import { createParamDecorator, ExecutionContext } from '@nestjs/common';
import { Request } from 'express';
import { AuthUser } from '@modules/auth/interfaces/auth-user.interface';

type AuthRequest = Request & { user?: AuthUser };

export const CurrentSessionId = createParamDecorator(
  (_data: unknown, context: ExecutionContext): string => {
    const req = context.switchToHttp().getRequest<AuthRequest>();
    if (!req.user?.sessionId) {
      throw new Error('Sesión no disponible: falta JwtAuthGuard');
    }
    return req.user.sessionId;
  },
);
