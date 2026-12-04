jest.mock('@modules/skills/guards/development-only.guard', () => ({
  DevelopmentOnlyGuard: class DevelopmentOnlyGuard {},
}));

import { NotFoundException } from '@nestjs/common';
import { UsersController } from './users.controller';

describe('UsersController', () => {
  const userId = '8b95718e-5c93-4326-a9cc-8852995fd61d';
  const service = {
    create: jest.fn(),
    findAll: jest.fn(),
    findOne: jest.fn(),
    update: jest.fn(),
    delete: jest.fn(),
  };
  const controller = new UsersController(service as never);

  beforeEach(() => jest.clearAllMocks());

  it('crea un usuario y devuelve el contrato HTTP esperado', async () => {
    const dto = {
      name: 'Persona de prueba',
      email: 'persona@example.com',
      password: 'PasswordSegura123',
    };
    const user = { id: userId, name: dto.name, email: dto.email };
    service.create.mockResolvedValue(user);
    await expect(controller.create(dto)).resolves.toEqual({
      message: 'Usuario creado',
      data: user,
    });
    expect(service.create).toHaveBeenCalledWith(dto);
  });

  it('lista usuarios', async () => {
    const list = [{ id: userId, name: 'Demo' }];
    service.findAll.mockResolvedValue(list);
    await expect(controller.findAll()).resolves.toEqual({
      message: 'Usuarios encontrados',
      data: list,
    });
    expect(service.findAll).toHaveBeenCalledTimes(1);
  });

  it('consulta un usuario por ID', async () => {
    const user = { id: userId, name: 'Demo' };
    service.findOne.mockResolvedValue(user);
    await expect(controller.findOne(userId)).resolves.toEqual({
      message: 'Usuario encontrado',
      data: user,
    });
    expect(service.findOne).toHaveBeenCalledWith(userId);
  });

  it('actualiza un usuario', async () => {
    const dto = { name: 'Nombre nuevo' };
    const user = { id: userId, ...dto };
    service.update.mockResolvedValue(user);
    await expect(controller.update(userId, dto)).resolves.toEqual({
      message: 'Usuario actualizado',
      data: user,
    });
    expect(service.update).toHaveBeenCalledWith(userId, dto);
  });

  it('elimina un usuario', async () => {
    const result = { id: userId };
    service.delete.mockResolvedValue(result);
    await expect(controller.delete(userId)).resolves.toEqual({
      message: 'Usuario eliminado',
      data: result,
    });
    expect(service.delete).toHaveBeenCalledWith(userId);
  });

  it('propaga un error de usuario no encontrado', async () => {
    const error = new NotFoundException('Usuario no encontrado');
    service.findOne.mockRejectedValue(error);
    await expect(controller.findOne(userId)).rejects.toBe(error);
  });

  it('cubre el fallback de metadata si no hay tipo de servicio en runtime', () => {
    const serviceModule = '@modules/users/services/users/users.service';
    try {
      jest.isolateModules(() => {
        jest.doMock(serviceModule, () => ({ UsersService: undefined }));
        const { UsersController: ControllerWithoutServiceMetadata } =
          jest.requireActual<typeof import('./users.controller')>(
            './users.controller',
          );

        expect(
          new ControllerWithoutServiceMetadata(service as never),
        ).toBeInstanceOf(ControllerWithoutServiceMetadata);
      });
    } finally {
      jest.dontMock(serviceModule);
    }
  });
});
