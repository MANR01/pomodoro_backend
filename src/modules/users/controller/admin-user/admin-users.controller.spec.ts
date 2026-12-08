import {
  GUARDS_METADATA,
  METHOD_METADATA,
  PATH_METADATA,
} from '@nestjs/common/constants';
import {
  RequestMethod,
  UnauthorizedException,
  ForbiddenException,
} from '@nestjs/common';
import { AdminUsersController } from './admin-users.controller';
import { AdminGuard } from '@modules/users/guards/admin.guard';
import { JwtAuthGuard } from '@modules/auth/guards/jwt-auth/jwt-auth.guard';

jest.mock('@modules/auth/guards/jwt-auth/jwt-auth.guard', () => ({
  JwtAuthGuard: class {},
}));
jest.mock('@modules/users/guards/admin.guard', () => ({
  AdminGuard: class {},
}));
jest.mock('@nestjs/config', () => ({ ConfigService: class {} }));

function getMethod(target: object, name: string): object {
  const method: unknown = Object.getOwnPropertyDescriptor(target, name)?.value;
  if (typeof method !== 'function') {
    throw new Error(`No se encontró el método ${name}`);
  }
  return method;
}

describe('AdminUsersController', () => {
  const users = {
    findAll: jest.fn(),
    create: jest.fn(),
    setActive: jest.fn(),
  };
  const controller = new AdminUsersController(users as never);

  beforeEach(() => jest.clearAllMocks());

  it('registra la ruta administrativa y exige JWT y permisos de administrador', () => {
    expect(Reflect.getMetadata(PATH_METADATA, AdminUsersController)).toBe(
      'admin/users',
    );
    expect(Reflect.getMetadata(GUARDS_METADATA, AdminUsersController)).toEqual([
      JwtAuthGuard,
      AdminGuard,
    ]);
    const listMethod = getMethod(AdminUsersController.prototype, 'list');
    const createMethod = getMethod(AdminUsersController.prototype, 'create');
    const statusMethod = getMethod(AdminUsersController.prototype, 'status');
    expect(Reflect.getMetadata(PATH_METADATA, listMethod)).toBe('/');
    expect(Reflect.getMetadata(METHOD_METADATA, listMethod)).toBe(
      RequestMethod.GET,
    );
    expect(Reflect.getMetadata(PATH_METADATA, createMethod)).toBe('/');
    expect(Reflect.getMetadata(METHOD_METADATA, createMethod)).toBe(
      RequestMethod.POST,
    );
    expect(Reflect.getMetadata(PATH_METADATA, statusMethod)).toBe(':id/status');
    expect(Reflect.getMetadata(METHOD_METADATA, statusMethod)).toBe(
      RequestMethod.PATCH,
    );
  });

  it('lista cuentas sin modificar la respuesta del servicio', async () => {
    const accounts = [{ id: 'u1', email: 'u1@example.com' }];
    users.findAll.mockResolvedValue(accounts);
    await expect(controller.list()).resolves.toEqual({
      message: 'Usuarios encontrados',
      data: accounts,
    });
    expect(users.findAll).toHaveBeenCalledTimes(1);
  });

  it('propaga el error del servicio al listar usuarios', async () => {
    const error = new ForbiddenException('Acceso denegado');
    users.findAll.mockRejectedValue(error);
    await expect(controller.list()).rejects.toBe(error);
  });

  it('delega la creación sin introducir permisos administrativos', async () => {
    const dto = {
      name: 'A',
      email: 'a@example.com',
      password: 'clave-segura-123',
    };
    const created = { id: 'u2', isAdmin: false };
    users.create.mockResolvedValue(created);
    await expect(controller.create(dto)).resolves.toEqual({
      message: 'Usuario creado',
      data: created,
    });
    expect(users.create).toHaveBeenCalledTimes(1);
    expect(users.create).toHaveBeenCalledWith(dto);
  });

  it('propaga el error al crear un usuario', async () => {
    const error = new ForbiddenException('Registro denegado');
    users.create.mockRejectedValue(error);
    await expect(controller.create({} as never)).rejects.toBe(error);
  });

  it.each([false, true])(
    'usa la identidad del token para cambiar el estado a %s',
    async (isActive) => {
      const updated = { id: 'u2', isActive };
      users.setActive.mockResolvedValue(updated);
      await expect(
        controller.status('admin', 'u2', { isActive }),
      ).resolves.toEqual({
        message: 'Estado actualizado',
        data: updated,
      });
      expect(users.setActive).toHaveBeenCalledTimes(1);
      expect(users.setActive).toHaveBeenCalledWith('admin', 'u2', isActive);
    },
  );

  it('propaga un rechazo al intentar modificar una cuenta', async () => {
    const error = new UnauthorizedException('Operación no permitida');
    users.setActive.mockRejectedValue(error);
    await expect(
      controller.status('admin', 'admin', { isActive: false }),
    ).rejects.toBe(error);
  });

  it('cubre fallbacks de metadata cuando faltan tipos en runtime', () => {
    const mockedModules = [
      '@modules/users/services/users/users.service',
      '@modules/users/dto/user.dto',
    ];

    try {
      jest.isolateModules(() => {
        jest.doMock(mockedModules[0], () => ({ UsersService: undefined }));
        jest.doMock(mockedModules[1], () => ({
          CreateUserDto: undefined,
          SetUserStatusDto: undefined,
        }));
        const { AdminUsersController: ControllerWithoutMetadataTypes } =
          jest.requireActual<typeof import('./admin-users.controller')>(
            './admin-users.controller',
          );
        expect(
          new ControllerWithoutMetadataTypes(users as never),
        ).toBeInstanceOf(ControllerWithoutMetadataTypes);
      });
    } finally {
      mockedModules.forEach((moduleName) => jest.dontMock(moduleName));
    }
  });
});
