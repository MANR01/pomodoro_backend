import { randomUUID } from 'node:crypto';
import {
  ConflictException,
  ForbiddenException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';

import { DataSource } from 'typeorm';
import { compare, hash } from 'bcryptjs';

import { User } from '@database/entities/user.entity';
import { AuthSession } from '@database/entities/auth-session.entity';

import { LoginDto } from '@modules/auth/dto/login.dto';
import { CreateUserDto } from '@modules/users/dto/user.dto';

import {
  refreshHash,
  newRefreshToken,
  ACCESS_SECONDS,
  REFRESH_DAYS,
  REFRESH_PATTERN,
} from '@modules/auth/service/token/token-hash';

@Injectable()
export class AuthService {
  constructor(
    private readonly dataSource: DataSource,
    private readonly jwtService: JwtService,
    private readonly config: ConfigService,
  ) {}

  private async accessToken(
    userId: string,
    sessionId: string,
  ): Promise<string> {
    return this.jwtService.signAsync(
      { sub: userId, sid: sessionId },
      {
        expiresIn: '15m',
        issuer: this.config.get<string>('JWT_ISSUER', 'pomodoro-api'),
        audience: this.config.get<string>('JWT_AUDIENCE', 'pomodoro-app'),
        algorithm: 'HS256',
      },
    );
  }

  async register(dto: CreateUserDto) {
    if (this.config.get<string>('REGISTRATION_ENABLED') !== 'true') {
      throw new ForbiddenException('El registro público está deshabilitado');
    }
    const repo = this.dataSource.getRepository(User);
    const email = dto.email.trim().toLowerCase();
    if (await repo.existsBy({ email })) {
      throw new ConflictException('Email ya registrado');
    }
    try {
      const user = await repo.save(
        repo.create({
          name: dto.name.trim(),
          email,
          passwordHash: await hash(dto.password, 12),
          isActive: true,
          isAdmin: false,
        }),
      );
      return {
        id: user.id,
        name: user.name,
        email: user.email,
        isActive: user.isActive,
      };
    } catch (error) {
      const cause: unknown = error;
      const code =
        typeof cause === 'object' && cause !== null && 'code' in cause
          ? cause.code
          : undefined;
      if (code === '23505') {
        throw new ConflictException('Email ya registrado');
      }
      throw error;
    }
  }

  async login(dto: LoginDto) {
    const email = dto.email.trim().toLowerCase();
    const user = await this.dataSource.getRepository(User).findOneBy({ email });
    const valid = user ? await compare(dto.password, user.passwordHash) : false;
    if (!user || !user.isActive || !valid) {
      throw new UnauthorizedException('Credenciales inválidas');
    }

    const sessions = this.dataSource.getRepository(AuthSession);
    const sessionId = randomUUID();
    const refreshToken = newRefreshToken(sessionId);
    await sessions.save(
      sessions.create({
        id: sessionId,
        userId: user.id,
        refreshTokenHash: refreshHash(refreshToken),
        expiresAt: new Date(Date.now() + REFRESH_DAYS * 24 * 60 * 60 * 1000),
        revokedAt: null,
      }),
    );

    return {
      accessToken: await this.accessToken(user.id, sessionId),
      refreshToken,
      tokenType: 'Bearer',
      expiresIn: ACCESS_SECONDS,
      refreshExpiresIn: REFRESH_DAYS * 24 * 60 * 60,
    };
  }

  async refresh(refreshToken: string) {
    const match = REFRESH_PATTERN.exec(refreshToken);
    if (!match) throw new UnauthorizedException('Refresh token inválido');

    const sessionId = match[1];
    const currentHash = refreshHash(refreshToken);
    const nextToken = newRefreshToken(sessionId);
    const now = new Date();
    const nextExpiry = new Date(
      now.getTime() + REFRESH_DAYS * 24 * 60 * 60 * 1000,
    );

    // Compare-and-swap is atomic in PostgreSQL: concurrent refresh calls cannot
    // rotate the same token twice, even across different backend instances.
    const sessionRepo = this.dataSource.getRepository(AuthSession);
    const nextHash = refreshHash(nextToken);
    const changed = await sessionRepo
      .createQueryBuilder()
      .update(AuthSession)
      .set({ refreshTokenHash: nextHash, expiresAt: nextExpiry })
      .where('id = :sessionId', { sessionId })
      .andWhere('refresh_token_hash = :currentHash', { currentHash })
      .andWhere('revoked_at IS NULL')
      .andWhere('expires_at > :now', { now })
      .execute();

    if (changed.affected !== 1) {
      throw new UnauthorizedException(
        'Refresh token inválido, vencido o ya utilizado',
      );
    }

    // No dependemos del formato de raw/RETURNING de TypeORM.
    // También evitamos emitir tokens de una sesión revocada o ya rotada otra vez.
    const session = await sessionRepo.findOneBy({ id: sessionId });
    if (
      !session ||
      session.revokedAt ||
      session.expiresAt <= new Date() ||
      session.refreshTokenHash !== nextHash
    ) {
      throw new UnauthorizedException('Sesión revocada o inválida');
    }

    const user = await this.dataSource.getRepository(User).findOneBy({
      id: session.userId,
    });
    if (!user || !user.isActive) {
      await this.logout(session.userId, sessionId);
      throw new UnauthorizedException('Usuario no disponible');
    }
    return {
      accessToken: await this.accessToken(user.id, sessionId),
      refreshToken: nextToken,
      tokenType: 'Bearer',
      expiresIn: ACCESS_SECONDS,
      refreshExpiresIn: REFRESH_DAYS * 24 * 60 * 60,
    };
  }

  async logout(userId: string, sessionId: string): Promise<void> {
    await this.dataSource
      .getRepository(AuthSession)
      .createQueryBuilder()
      .update(AuthSession)
      .set({ revokedAt: new Date() })
      .where('id = :sessionId', { sessionId })
      .andWhere('user_id = :userId', { userId })
      .andWhere('revoked_at IS NULL')
      .execute();
  }

  async me(userId: string) {
    const user = await this.dataSource
      .getRepository(User)
      .findOneBy({ id: userId });
    if (!user || !user.isActive) {
      throw new UnauthorizedException('Usuario no disponible');
    }
    return {
      id: user.id,
      name: user.name,
      email: user.email,
      isActive: user.isActive,
      isAdmin: user.isAdmin,
    };
  }
}
