import { ExecutionContext, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';
import { DataSource } from 'typeorm';
import { User } from '@database/entities/user.entity';
import { AuthSession } from '@database/entities/auth-session.entity';
import { JwtAuthGuard } from './jwt-auth.guard';

jest.mock('@nestjs/jwt', () => ({ JwtService: class {} }));
jest.mock('@nestjs/config', () => ({ ConfigService: class {} }));

describe('JwtAuthGuard', () => {
  const id = '5e201dfc-634c-462d-9f1c-d1cc55f63393';
  const sid = '5f7691e4-b443-4c78-897f-08fc68da8314';
  const userRepo = { findOneBy: jest.fn() };
  const sessionRepo = { findOneBy: jest.fn() };
  const jwt = { verifyAsync: jest.fn() };
  const config = { get: jest.fn((_key: string, fallback: string) => fallback) };
  const dataSource = {
    getRepository: jest.fn((entity: unknown) => {
      if (entity === User) return userRepo;
      if (entity === AuthSession) return sessionRepo;
      throw new Error('Unexpected repository');
    }),
  };
  const guard = new JwtAuthGuard(
    jwt as unknown as JwtService,
    config as unknown as ConfigService,
    dataSource as unknown as DataSource,
  );
  const req: {
    headers: { authorization?: string };
    user?: { id: string; sessionId: string };
  } = { headers: {} };
  const context = {
    switchToHttp: () => ({ getRequest: () => req }),
  } as unknown as ExecutionContext;
  beforeEach(() => {
    jest.clearAllMocks();
    req.headers = { authorization: 'Bearer token-firmado' };
    delete req.user;
    jwt.verifyAsync.mockResolvedValue({ sub: id, sid });
    userRepo.findOneBy.mockResolvedValue({ id, isActive: true });
    sessionRepo.findOneBy.mockResolvedValue({
      id: sid,
      userId: id,
      revokedAt: null,
      expiresAt: new Date(Date.now() + 60000),
    });
  });

  it('extrae sub y sid y valida sesión vigente', async () => {
    await expect(guard.canActivate(context)).resolves.toBe(true);
    expect(req.user).toEqual({ id, sessionId: sid });
    expect(sessionRepo.findOneBy).toHaveBeenCalledWith({ id: sid, userId: id });
    expect(jwt.verifyAsync).toHaveBeenCalledWith(
      'token-firmado',
      expect.objectContaining({ algorithms: ['HS256'] }),
    );
  });

  it('rechaza headers sin Bearer y JWT inválido', async () => {
    req.headers.authorization = 'Basic token';
    await expect(guard.canActivate(context)).rejects.toBeInstanceOf(
      UnauthorizedException,
    );
    req.headers.authorization = 'Bearer token-firmado';
    jwt.verifyAsync.mockRejectedValueOnce(new Error('expired'));
    await expect(guard.canActivate(context)).rejects.toBeInstanceOf(
      UnauthorizedException,
    );
  });

  it('rechaza identificadores inválidos o token anterior sin sid', async () => {
    jwt.verifyAsync.mockResolvedValueOnce({ sub: 'invalido', sid });
    await expect(guard.canActivate(context)).rejects.toBeInstanceOf(
      UnauthorizedException,
    );
    jwt.verifyAsync.mockResolvedValueOnce({ sub: id });
    await expect(guard.canActivate(context)).rejects.toBeInstanceOf(
      UnauthorizedException,
    );
    jwt.verifyAsync.mockResolvedValueOnce({ sub: id, sid: 'invalido' });
    await expect(guard.canActivate(context)).rejects.toBeInstanceOf(
      UnauthorizedException,
    );
  });

  it('rechaza usuarios inactivos y sesiones ausentes', async () => {
    userRepo.findOneBy.mockResolvedValueOnce({ id, isActive: false });
    await expect(guard.canActivate(context)).rejects.toBeInstanceOf(
      UnauthorizedException,
    );
    sessionRepo.findOneBy.mockResolvedValueOnce(null);
    await expect(guard.canActivate(context)).rejects.toBeInstanceOf(
      UnauthorizedException,
    );
  });

  it('rechaza sesión revocada o vencida', async () => {
    sessionRepo.findOneBy.mockResolvedValueOnce({
      id: sid,
      revokedAt: new Date(),
      expiresAt: new Date(Date.now() + 10000),
    });
    await expect(guard.canActivate(context)).rejects.toBeInstanceOf(
      UnauthorizedException,
    );
    sessionRepo.findOneBy.mockResolvedValueOnce({
      id: sid,
      revokedAt: null,
      expiresAt: new Date(Date.now() - 10000),
    });
    await expect(guard.canActivate(context)).rejects.toBeInstanceOf(
      UnauthorizedException,
    );
  });
});
