import {
  CanActivate,
  ExecutionContext,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { DataSource } from 'typeorm';
import { Request } from 'express';
import {
  ACCESS_COOKIE,
  readCookie,
} from '@modules/auth/utils/cookies/browser-cookies';

import { User } from '@database/entities/user.entity';
import { AuthSession } from '@database/entities/auth-session.entity';
import {
  AccessTokenPayload,
  AuthUser,
} from '@modules/auth/interfaces/auth-user.interface';

type AuthRequest = Request & { user?: AuthUser };
const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

@Injectable()
export class JwtAuthGuard implements CanActivate {
  constructor(
    private readonly jwtService: JwtService,
    private readonly config: ConfigService,
    private readonly dataSource: DataSource,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const req = context.switchToHttp().getRequest<AuthRequest>();
    const authorization = req.headers.authorization;
    const token =
      authorization && /^Bearer [^\s]+$/.test(authorization)
        ? authorization.substring(7)
        : this.config.get<string>('AUTH_COOKIE_ENABLED') === 'true'
          ? readCookie(req, ACCESS_COOKIE)
          : undefined;
    if (!token) throw new UnauthorizedException('Token requerido');
    let payload: AccessTokenPayload;
    try {
      payload = await this.jwtService.verifyAsync<AccessTokenPayload>(token, {
        algorithms: ['HS256'],
        issuer: this.config.get<string>('JWT_ISSUER', 'pomodoro-api'),
        audience: this.config.get<string>('JWT_AUDIENCE', 'pomodoro-app'),
      });
    } catch {
      throw new UnauthorizedException('Token inválido o vencido');
    }
    if (
      !payload ||
      typeof payload.sub !== 'string' ||
      !UUID_PATTERN.test(payload.sub) ||
      typeof payload.sid !== 'string' ||
      !UUID_PATTERN.test(payload.sid)
    ) {
      throw new UnauthorizedException('Token inválido');
    }
    const user = await this.dataSource
      .getRepository(User)
      .findOneBy({ id: payload.sub });
    if (!user || !user.isActive) {
      throw new UnauthorizedException('Usuario no disponible');
    }
    const session = await this.dataSource.getRepository(AuthSession).findOneBy({
      id: payload.sid,
      userId: user.id,
    });
    if (!session || session.revokedAt || session.expiresAt <= new Date()) {
      throw new UnauthorizedException('Sesión revocada o vencida');
    }
    req.user = { id: user.id, sessionId: session.id };
    return true;
  }
}
