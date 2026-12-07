import { UsersService } from '@modules/users/services/users/users.service';
import { MyUsersController } from './my-users.controller';

jest.mock('@modules/auth/guards/jwt-auth.guard', () => ({
  JwtAuthGuard: class {},
}));
jest.mock('@nestjs/config', () => ({ ConfigService: class {} }));

describe('MyUsersController', () => {
  const users = { findOne: jest.fn(), update: jest.fn() };
  const controller = new MyUsersController(users as unknown as UsersService);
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
});
