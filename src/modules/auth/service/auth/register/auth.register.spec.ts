import { ConflictException, ForbiddenException } from '@nestjs/common';
import { AuthService } from '@modules/auth/service/auth/auth.service';
import { User } from '@database/entities/user.entity';

jest.mock('@nestjs/jwt', () => ({ JwtService: class {} }));
jest.mock('@nestjs/config', () => ({ ConfigService: class {} }));
jest.mock('bcryptjs', () => ({
  hash: jest.fn().mockResolvedValue('hash-falso'),
  compare: jest.fn(),
}));

describe('Registro de usuarios', () => {
  const users = {
    existsBy: jest.fn(),
    create: jest.fn((u: unknown) => u),
    save: jest.fn(),
  };
  const source = {
    getRepository: jest.fn((entity: unknown) => {
      if (entity === User) return users;
      throw Error('unexpected');
    }),
  };
  const config = {
    get: jest.fn((name: string) =>
      name === 'REGISTRATION_ENABLED' ? 'true' : undefined,
    ),
  };
  const service = new AuthService(
    source as never,
    {} as never,
    config as never,
  );
  const dto = {
    name: '  Ana ',
    email: ' ANA@Example.com ',
    password: 'Clave-larga-12345',
  };
  beforeEach(() => {
    jest.clearAllMocks();
    users.existsBy.mockResolvedValue(false);
    users.save.mockImplementation((u: unknown) =>
      Promise.resolve({ id: 'abc', ...(u as object) }),
    );
    config.get.mockReturnValue('true');
  });
  it('registra activo y normalizado sin privilegios ni hash en respuesta', async () => {
    expect(await service.register(dto)).toEqual({
      id: 'abc',
      name: 'Ana',
      email: 'ana@example.com',
      isActive: true,
    });
    expect(users.create).toHaveBeenCalledWith(
      expect.objectContaining({
        isAdmin: false,
        isActive: true,
        email: 'ana@example.com',
      }),
    );
  });
  it('desactiva registro en configuración', async () => {
    config.get.mockReturnValue('false');
    await expect(service.register(dto)).rejects.toBeInstanceOf(
      ForbiddenException,
    );
    expect(users.save).not.toHaveBeenCalled();
  });
  it('rechaza duplicados antes y después de guardar', async () => {
    users.existsBy.mockResolvedValueOnce(true);
    await expect(service.register(dto)).rejects.toBeInstanceOf(
      ConflictException,
    );
    users.save.mockRejectedValueOnce({ code: '23505' });
    await expect(service.register(dto)).rejects.toBeInstanceOf(
      ConflictException,
    );
  });
  it('propaga errores inesperados', async () => {
    users.save.mockRejectedValueOnce(new Error('database-offline'));
    await expect(service.register(dto)).rejects.toThrow('database-offline');
  });
});
