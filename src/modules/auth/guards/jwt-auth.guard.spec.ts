import { ExecutionContext, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';
import { DataSource } from 'typeorm';
import { JwtAuthGuard } from './jwt-auth.guard';

jest.mock('@nestjs/jwt', () => ({ JwtService: class {} }));
jest.mock('@nestjs/config', () => ({ ConfigService: class {} }));

describe('JwtAuthGuard', () => {
  const repo = { findOneBy: jest.fn() };
  const jwt = { verifyAsync: jest.fn() };
  const config = { get: jest.fn((key: string, fallback: string) => fallback) };
  const dataSource = { getRepository: jest.fn(() => repo) };
  const guard = new JwtAuthGuard(
    jwt as unknown as JwtService,
    config as unknown as ConfigService,
    dataSource as unknown as DataSource,
  );
  const id = '5e201dfc-634c-462d-9f1c-d1cc55f63393';
  const req: { headers: { authorization?: string }; user?: { id: string } } = {
    headers: {},
  };
  const context = {
    switchToHttp: () => ({ getRequest: () => req }),
  } as unknown as ExecutionContext;
  beforeEach(() => {
    jest.clearAllMocks();
    req.headers = { authorization: 'Bearer token-firmado' };
    delete req.user;
    jwt.verifyAsync.mockResolvedValue({ sub: id });
    repo.findOneBy.mockResolvedValue({ id, isActive: true });
  });
  it('extrae ID de sub y lo asigna a request', async () => {
    await expect(guard.canActivate(context)).resolves.toBe(true);
    expect(req.user).toEqual({ id });
    expect(jwt.verifyAsync).toHaveBeenCalledWith(
      'token-firmado',
      expect.objectContaining({ algorithms: ['HS256'] }),
    );
  });
  it('rechaza cabeceras sin Bearer', async () => {
    req.headers.authorization = 'Basic token';
    await expect(guard.canActivate(context)).rejects.toBeInstanceOf(
      UnauthorizedException,
    );
  });
  it('rechaza JWT inválido', async () => {
    jwt.verifyAsync.mockRejectedValue(new Error('expired'));
    await expect(guard.canActivate(context)).rejects.toBeInstanceOf(
      UnauthorizedException,
    );
  });
  it('rechaza sub inválido', async () => {
    jwt.verifyAsync.mockResolvedValue({ sub: 'invalido' });
    await expect(guard.canActivate(context)).rejects.toBeInstanceOf(
      UnauthorizedException,
    );
  });
  it('rechaza usuarios inactivos', async () => {
    repo.findOneBy.mockResolvedValue({ id, isActive: false });
    await expect(guard.canActivate(context)).rejects.toBeInstanceOf(
      UnauthorizedException,
    );
  });
});
