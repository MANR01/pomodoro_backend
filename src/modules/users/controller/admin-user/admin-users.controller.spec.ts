import { AdminUsersController } from '@modules/users/controller/admin-user/admin-users.controller';
import { UsersService } from '@modules/users/services/users/users.service';

jest.mock('@app/modules/auth/guards/jwt-auth/jwt-auth.guard', () => ({
  JwtAuthGuard: class {},
}));
jest.mock('@modules/users/guards/admin.guard', () => ({
  AdminGuard: class {},
}));
jest.mock('@nestjs/config', () => ({ ConfigService: class {} }));

describe('AdminUsersController', () => {
  const users = { findAll: jest.fn(), create: jest.fn(), setActive: jest.fn() };
  const controller = new AdminUsersController(users as unknown as UsersService);
  beforeEach(() => jest.clearAllMocks());
  it('lista cuentas sin datos sensibles', async () => {
    users.findAll.mockResolvedValue([{ id: 'u1' }]);
    expect(await controller.list()).toEqual({
      message: 'Usuarios encontrados',
      data: [{ id: 'u1' }],
    });
  });
  it('delega creación sin aceptar privilegios de cliente', async () => {
    const dto = {
      name: 'A',
      email: 'a@example.com',
      password: 'clave-segura-123',
    };
    users.create.mockResolvedValue({ id: 'u2' });
    expect(await controller.create(dto)).toEqual({
      message: 'Usuario creado',
      data: { id: 'u2' },
    });
    expect(users.create).toHaveBeenCalledWith(dto);
  });
  it('delega estado usando identidad de administrador del token', async () => {
    users.setActive.mockResolvedValue({ id: 'u2', isActive: false });
    expect(await controller.status('admin', 'u2', { isActive: false })).toEqual(
      {
        message: 'Estado actualizado',
        data: { id: 'u2', isActive: false },
      },
    );
    expect(users.setActive).toHaveBeenCalledWith('admin', 'u2', false);
  });
});
