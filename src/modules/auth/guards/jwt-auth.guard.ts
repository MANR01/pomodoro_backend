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

import { User } from '@database/entities/user.entity';
import {
  AccessTokenPayload,
  AuthUser,
} from '@modules/auth/interfaces/auth-user.interface';

type AuthRequest = Request & { user?: AuthUser };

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
    if (!authorization || !/^Bearer [^\s]+$/.test(authorization)) {
      throw new UnauthorizedException('Token requerido');
    }
    const token = authorization.substring(7);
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
      !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
        payload.sub,
      )
    ) {
      throw new UnauthorizedException('Token inválido');
    }
    const user = await this.dataSource
      .getRepository(User)
      .findOneBy({ id: payload.sub });
    if (!user || !user.isActive) {
      throw new UnauthorizedException('Usuario no disponible');
    }
    req.user = { id: user.id };
    return true;
  }
}
