import type { Request, Response } from 'express';
import { AuthController } from '@modules/auth/controller/auth/auth.controller';
import { AuthService } from '@modules/auth/service/auth/auth.service';
import { ConfigService } from '@nestjs/config';

jest.mock('@app/modules/auth/guards/jwt-auth/jwt-auth.guard', () => ({
  JwtAuthGuard: class {},
}));
jest.mock('@nestjs/jwt', () => ({ JwtService: class {} }));
jest.mock('@nestjs/config', () => ({ ConfigService: class {} }));

describe('AuthController (cookies HttpOnly)', () => {
  const tokens = {
    accessToken: 'access-secret',
    refreshToken:
      '11111111-1111-4111-8111-111111111111.aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa',
    expiresIn: 900,
    refreshExpiresIn: 2592000,
  };
  const auth = {
    login: jest.fn().mockResolvedValue(tokens),
    refresh: jest.fn().mockResolvedValue(tokens),
    logout: jest.fn().mockResolvedValue(undefined),
  };
  const config = {
    get: jest.fn(
      (name: string) =>
        ({
          AUTH_COOKIE_ENABLED: 'true',
          JWT_ACCESS_SECRET: 'secret-with-at-least-32-characters',
          NODE_ENV: 'development',
        })[name],
    ),
  };
  const controller = new AuthController(
    auth as unknown as AuthService,
    config as unknown as ConfigService,
  );
  const createResponse = () => {
    const values: string[] = [];
    const response = {
      append: jest.fn((_name: string, value: string) => values.push(value)),
    } as unknown as Response;
    return { response, values };
  };
  beforeEach(() => jest.clearAllMocks());

  it('login establece cookies y no expone JWT en JSON', async () => {
    const { response, values } = createResponse();
    const result = await controller.login(
      { email: 'demo@test.com', password: '123456789012' },
      response,
    );
    expect(result.data).toEqual({ authenticated: true });
    expect(JSON.stringify(result)).not.toContain('access-secret');
    expect(values).toHaveLength(3);
    expect(values[0]).toContain('HttpOnly');
  });

  it('refresh usa exclusivamente la cookie y rota los valores', async () => {
    const { response, values } = createResponse();
    const request = {
      headers: { cookie: 'jp_refresh=refresh-secret' },
    } as Request;
    const result = await controller.refresh(undefined, request, response);
    expect(auth.refresh).toHaveBeenCalledWith('refresh-secret');
    expect(result.data).toEqual({ authenticated: true });
    expect(values).toHaveLength(3);
  });

  it('logout revoca la sesión y elimina las tres cookies', async () => {
    const { response, values } = createResponse();
    expect(await controller.logout('u1', 's1', response)).toEqual({
      message: 'Sesión cerrada',
    });
    expect(auth.logout).toHaveBeenCalledWith('u1', 's1');
    expect(values).toHaveLength(3);
    expect(values.every((cookie) => cookie.includes('Max-Age=0'))).toBe(true);
  });
});
