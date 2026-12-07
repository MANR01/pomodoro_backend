import { AuthService } from '@modules/auth/service/auth.service';
import { AuthController } from './auth.controller';

jest.mock('@modules/auth/guards/jwt-auth.guard', () => ({
  JwtAuthGuard: class {},
}));
jest.mock('@nestjs/jwt', () => ({ JwtService: class {} }));
jest.mock('@nestjs/config', () => ({ ConfigService: class {} }));

describe('AuthController', () => {
  const auth = { login: jest.fn(), me: jest.fn() };
  const controller = new AuthController(auth as unknown as AuthService);
  beforeEach(() => jest.clearAllMocks());
  it('delega login', async () => {
    auth.login.mockResolvedValue({ accessToken: 'jwt' });
    const dto = { email: 'demo@example.com', password: '123' };
    expect(await controller.login(dto)).toEqual({
      message: 'Sesión iniciada',
      data: { accessToken: 'jwt' },
    });
    expect(auth.login).toHaveBeenCalledWith(dto);
  });
  it('delega me usando la identidad', async () => {
    auth.me.mockResolvedValue({ id: 'user-1' });
    expect(await controller.me('user-1')).toEqual({
      message: 'Usuario autenticado',
      data: { id: 'user-1' },
    });
    expect(auth.me).toHaveBeenCalledWith('user-1');
  });
});
