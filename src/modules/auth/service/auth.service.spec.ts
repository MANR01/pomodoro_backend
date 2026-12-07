import { UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { DataSource } from 'typeorm';
import { hash } from 'bcryptjs';
import { AuthService } from './auth.service';

jest.mock('@nestjs/jwt', () => ({ JwtService: class {} }));
jest.mock('@nestjs/config', () => ({ ConfigService: class {} }));

describe('AuthService', () => {
  const repo = { findOneBy: jest.fn() };
  const source = { getRepository: jest.fn(() => repo) };
  const jwt = { signAsync: jest.fn() };
  const config = { get: jest.fn((key: string, fallback: string) => fallback) };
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
    repo.findOneBy.mockResolvedValue({
      id: 'id-1',
      name: 'Test',
      email: 'demo@example.com',
      isActive: true,
      passwordHash,
    });
    jwt.signAsync.mockResolvedValue('jwt-firmado');
  });

  it('crea JWT que contiene exclusivamente sub como payload propio', async () => {
    const result = await service.login({
      email: ' DEMO@example.com ',
      password: 'Clave-segura-12345',
    });
    expect(result).toEqual({
      accessToken: 'jwt-firmado',
      tokenType: 'Bearer',
      expiresIn: 900,
    });
    expect(repo.findOneBy).toHaveBeenCalledWith({ email: 'demo@example.com' });
    expect(jwt.signAsync).toHaveBeenCalledWith(
      { sub: 'id-1' },
      expect.objectContaining({
        expiresIn: '15m',
        algorithm: 'HS256',
      }),
    );
  });

  it('rechaza contraseña incorrecta', async () => {
    await expect(
      service.login({ email: 'demo@example.com', password: 'incorrecta' }),
    ).rejects.toBeInstanceOf(UnauthorizedException);
  });

  it('rechaza usuario inexistente', async () => {
    repo.findOneBy.mockResolvedValue(null);
    await expect(
      service.login({
        email: 'demo@example.com',
        password: 'Clave-segura-12345',
      }),
    ).rejects.toBeInstanceOf(UnauthorizedException);
  });

  it('rechaza usuario desactivado', async () => {
    repo.findOneBy.mockResolvedValue({
      id: 'id-1',
      isActive: false,
      passwordHash,
    });
    await expect(
      service.login({
        email: 'demo@example.com',
        password: 'Clave-segura-12345',
      }),
    ).rejects.toBeInstanceOf(UnauthorizedException);
  });

  it('me no revela hash de contraseña', async () => {
    expect(await service.me('id-1')).toEqual({
      id: 'id-1',
      name: 'Test',
      email: 'demo@example.com',
      isActive: true,
    });
  });

  it('me rechaza identidad inactiva o inexistente', async () => {
    repo.findOneBy.mockResolvedValue(null);
    await expect(service.me('id-1')).rejects.toBeInstanceOf(
      UnauthorizedException,
    );
    repo.findOneBy.mockResolvedValue({ id: 'id-1', isActive: false });
    await expect(service.me('id-1')).rejects.toBeInstanceOf(
      UnauthorizedException,
    );
  });
});
