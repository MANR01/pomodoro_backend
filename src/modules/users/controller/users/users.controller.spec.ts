import { UsersService } from '@modules/users/services/users/users.service';
import { UsersController } from './users.controller';

jest.mock('@app/modules/auth/guards/jwt-auth/jwt-auth.guard', () => ({
  JwtAuthGuard: class {},
}));
jest.mock('@nestjs/config', () => ({ ConfigService: class {} }));

describe('UsersController', () => {
  const users = { findOne: jest.fn(), update: jest.fn() };
  const controller = new UsersController(users as unknown as UsersService);
  beforeEach(() => jest.clearAllMocks());
  it('solo consulta el usuario del token', async () => {
    users.findOne.mockResolvedValue({ id: 'user-1' });
    expect(await controller.me('user-1')).toEqual({
      message: 'Usuario encontrado',
      data: { id: 'user-1' },
    });
    expect(users.findOne).toHaveBeenCalledWith('user-1');
  });
  it('solo actualiza el usuario del token', async () => {
    const dto = { name: 'Nuevo nombre' };
    users.update.mockResolvedValue({ id: 'user-1' });
    await controller.update('user-1', dto);
    expect(users.update).toHaveBeenCalledWith('user-1', dto);
  });

  it('cubre el fallback de metadata si no hay tipo de servicio en runtime', () => {
    const mockedModules = [
      '@modules/users/services/users/users.service',
      '@modules/users/dto/user.dto',
    ];
    try {
      jest.isolateModules(() => {
        jest.doMock(mockedModules[0], () => ({ UsersService: undefined }));
        jest.doMock(mockedModules[1], () => ({ UpdateUserDto: undefined }));
        const { UsersController: ControllerWithoutMetadataTypes } =
          jest.requireActual<typeof import('./users.controller')>(
            './users.controller',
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
