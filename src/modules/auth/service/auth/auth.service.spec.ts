import { UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { DataSource } from 'typeorm';
import { hash } from 'bcryptjs';
import { User } from '@database/entities/user.entity';
import { AuthSession } from '@database/entities/auth-session.entity';
import { AuthService } from './auth.service';

jest.mock('@nestjs/jwt', () => ({ JwtService: class {} }));
jest.mock('@nestjs/config', () => ({ ConfigService: class {} }));

describe('AuthService', () => {
  const id = '5e201dfc-634c-462d-9f1c-d1cc55f63393';
  type SessionUpdate = {
    refreshTokenHash?: string;
    expiresAt?: Date;
    revokedAt?: Date;
  };
  type SavedSession = {
    id: string;
    userId: string;
    refreshTokenHash: string;
  };
  const isSavedSession = (value: unknown): value is SavedSession =>
    typeof value === 'object' &&
    value !== null &&
    'id' in value &&
    typeof value.id === 'string' &&
    'userId' in value &&
    typeof value.userId === 'string' &&
    'refreshTokenHash' in value &&
    typeof value.refreshTokenHash === 'string';
  const savedSessions: SavedSession[] = [];
  let latestSessionUpdate: SessionUpdate | undefined;
  let latestSessionId: string | undefined;
  const userRepo = { findOneBy: jest.fn() };
  const queryBuilder = {
    update: jest.fn().mockReturnThis(),
    set: jest.fn(),
    where: jest.fn().mockReturnThis(),
    andWhere: jest.fn().mockReturnThis(),
    returning: jest.fn().mockReturnThis(),
    execute: jest.fn(),
  };
  const sessions = {
    create: jest.fn((value: unknown) => value),
    save: jest.fn((value: unknown) => {
      if (!isSavedSession(value)) {
        throw new Error('Invalid saved auth session');
      }
      savedSessions.push(value);
      return Promise.resolve(value);
    }),
    update: jest.fn(),
    findOneBy: jest.fn(),
    createQueryBuilder: jest.fn(() => queryBuilder),
  };
  const source = {
    getRepository: jest.fn((entity: unknown) => {
      if (entity === User) return userRepo;
      if (entity === AuthSession) return sessions;
      throw new Error('Unexpected repository');
    }),
  };
  const jwt = { signAsync: jest.fn() };
  const config = { get: jest.fn((_key: string, fallback: string) => fallback) };
  const service = new AuthService(
    source as unknown as DataSource,
    jwt as unknown as JwtService,
    config as unknown as ConfigService,
  );
  let passwordHash: string;
  beforeAll(async () => {
    passwordHash = await hash('Clave-segura-12345', 4);
  });
  beforeEach(() => {
    jest.clearAllMocks();
    savedSessions.length = 0;
    latestSessionUpdate = undefined;
    latestSessionId = undefined;
    queryBuilder.set.mockImplementation((update: SessionUpdate) => {
      latestSessionUpdate = update;
      return queryBuilder;
    });
    queryBuilder.where.mockImplementation(
      (_condition: string, parameters?: { sessionId?: unknown }) => {
        if (typeof parameters?.sessionId === 'string') {
          latestSessionId = parameters.sessionId;
        }
        return queryBuilder;
      },
    );
    userRepo.findOneBy.mockResolvedValue({
      id,
      name: 'Test',
      email: 'demo@example.com',
      isActive: true,
      isAdmin: false,
      passwordHash,
    });
    jwt.signAsync.mockResolvedValue('jwt-firmado');
    queryBuilder.execute.mockResolvedValue({ affected: 1 });
    sessions.findOneBy.mockImplementation(({ id: sessionId }: { id: string }) =>
      Promise.resolve({
        id: sessionId,
        userId: id,
        revokedAt: null,
        expiresAt:
          latestSessionUpdate?.expiresAt ?? new Date(Date.now() + 60_000),
        refreshTokenHash: latestSessionUpdate?.refreshTokenHash,
      }),
    );
  });

  it('login emite access y refresh; guarda solo el hash', async () => {
    const result = await service.login({
      email: ' DEMO@example.com ',
      password: 'Clave-segura-12345',
    });
    expect(result.accessToken).toBe('jwt-firmado');
    expect(result.tokenType).toBe('Bearer');
    expect(result.expiresIn).toBe(900);
    expect(result.refreshExpiresIn).toBe(30 * 24 * 60 * 60);
    expect(result.refreshToken).toMatch(/^[0-9a-f-]{36}\.[A-Za-z0-9_-]{64}$/i);
    const saved = savedSessions[0];
    if (!saved) throw new Error('Session was not persisted');
    expect(saved.userId).toBe(id);
    expect(saved.refreshTokenHash).toMatch(/^[a-f0-9]{64}$/);
    expect(saved.refreshTokenHash).not.toContain(result.refreshToken);
    expect(jwt.signAsync).toHaveBeenCalledWith(
      { sub: id, sid: saved.id },
      expect.objectContaining({ expiresIn: '15m', algorithm: 'HS256' }),
    );
  });

  it('rechaza clave incorrecta, usuario inexistente e inactivo', async () => {
    await expect(
      service.login({ email: 'demo@example.com', password: 'incorrecta' }),
    ).rejects.toBeInstanceOf(UnauthorizedException);
    userRepo.findOneBy.mockResolvedValueOnce(null);
    await expect(
      service.login({
        email: 'demo@example.com',
        password: 'Clave-segura-12345',
      }),
    ).rejects.toBeInstanceOf(UnauthorizedException);
    userRepo.findOneBy.mockResolvedValueOnce({
      id,
      isActive: false,
      passwordHash,
    });
    await expect(
      service.login({
        email: 'demo@example.com',
        password: 'Clave-segura-12345',
      }),
    ).rejects.toBeInstanceOf(UnauthorizedException);
    expect(sessions.save).not.toHaveBeenCalled();
  });

  it('refresh rota el token de forma atómica', async () => {
    const login = await service.login({
      email: 'demo@example.com',
      password: 'Clave-segura-12345',
    });
    const result = await service.refresh(login.refreshToken);
    expect(result.refreshToken).not.toBe(login.refreshToken);
    expect(result.accessToken).toBe('jwt-firmado');
    expect(queryBuilder.update).toHaveBeenCalledWith(AuthSession);
    expect(queryBuilder.where).toHaveBeenCalledWith(
      'id = :sessionId',
      expect.any(Object),
    );
    expect(queryBuilder.andWhere).toHaveBeenCalledWith(
      'refresh_token_hash = :currentHash',
      expect.any(Object),
    );
    expect(queryBuilder.andWhere).toHaveBeenCalledWith('revoked_at IS NULL');
    expect(queryBuilder.andWhere).toHaveBeenCalledWith(
      'expires_at > :now',
      expect.any(Object),
    );
    const rotatedSessionId = latestSessionId;
    if (!rotatedSessionId) throw new Error('Refresh session id was not set');
    expect(sessions.findOneBy).toHaveBeenCalledWith({ id: rotatedSessionId });
    expect(jwt.signAsync).toHaveBeenLastCalledWith(
      { sub: id, sid: rotatedSessionId },
      {
        expiresIn: '15m',
        issuer: 'pomodoro-api',
        audience: 'pomodoro-app',
        algorithm: 'HS256',
      },
    );
  });

  it('rechaza token mal formado, repetido o vencido', async () => {
    await expect(service.refresh('mal-formado')).rejects.toBeInstanceOf(
      UnauthorizedException,
    );
    expect(queryBuilder.execute).not.toHaveBeenCalled();
    const login = await service.login({
      email: 'demo@example.com',
      password: 'Clave-segura-12345',
    });
    queryBuilder.execute.mockResolvedValueOnce({ affected: 0, raw: [] });
    await expect(service.refresh(login.refreshToken)).rejects.toBeInstanceOf(
      UnauthorizedException,
    );
  });

  it('rechaza sesión ausente después de rotar sin producir TypeError', async () => {
    const login = await service.login({
      email: 'demo@example.com',
      password: 'Clave-segura-12345',
    });
    sessions.findOneBy.mockResolvedValueOnce(null);

    await expect(service.refresh(login.refreshToken)).rejects.toBeInstanceOf(
      UnauthorizedException,
    );
  });

  it('rechaza sesión revocada después de rotar', async () => {
    const login = await service.login({
      email: 'demo@example.com',
      password: 'Clave-segura-12345',
    });
    sessions.findOneBy.mockResolvedValueOnce({
      userId: id,
      revokedAt: new Date(),
      expiresAt: new Date(Date.now() + 60_000),
    });

    await expect(service.refresh(login.refreshToken)).rejects.toBeInstanceOf(
      UnauthorizedException,
    );
  });

  it('revoca sesión si usuario deja de estar activo al refrescar', async () => {
    const login = await service.login({
      email: 'demo@example.com',
      password: 'Clave-segura-12345',
    });
    userRepo.findOneBy.mockResolvedValueOnce({ id, isActive: false });
    await expect(service.refresh(login.refreshToken)).rejects.toBeInstanceOf(
      UnauthorizedException,
    );
    expect(queryBuilder.set).toHaveBeenCalledWith({
      revokedAt: expect.any(Date) as Date,
    });
    expect(queryBuilder.andWhere).toHaveBeenCalledWith('user_id = :userId', {
      userId: id,
    });
  });

  it('logout revoca únicamente la sesión del usuario', async () => {
    const sid = '5f7691e4-b443-4c78-897f-08fc68da8314';
    await service.logout(id, sid);
    expect(queryBuilder.where).toHaveBeenCalledWith('id = :sessionId', {
      sessionId: sid,
    });
    expect(queryBuilder.andWhere).toHaveBeenCalledWith('user_id = :userId', {
      userId: id,
    });
    expect(queryBuilder.andWhere).toHaveBeenCalledWith('revoked_at IS NULL');
  });

  it('me no revela hash y rechaza usuarios inactivos', async () => {
    expect(await service.me(id)).toEqual({
      id,
      name: 'Test',
      email: 'demo@example.com',
      isActive: true,
      isAdmin: false,
    });
    userRepo.findOneBy.mockResolvedValueOnce({
      id,
      name: 'Test',
      email: 'demo@example.com',
      isActive: true,
      isAdmin: true,
    });
    await expect(service.me(id)).resolves.toEqual({
      id,
      name: 'Test',
      email: 'demo@example.com',
      isActive: true,
      isAdmin: true,
    });
    userRepo.findOneBy.mockResolvedValueOnce(null);
    await expect(service.me(id)).rejects.toBeInstanceOf(UnauthorizedException);
    userRepo.findOneBy.mockResolvedValueOnce({ id, isActive: false });
    await expect(service.me(id)).rejects.toBeInstanceOf(UnauthorizedException);
  });
});
