import { AuthService } from '@modules/auth/service/auth.service';
import { AuthController } from './auth.controller';

jest.mock('@modules/auth/guards/jwt-auth.guard', () => ({
  JwtAuthGuard: class {},
}));
jest.mock('@nestjs/jwt', () => ({ JwtService: class {} }));
jest.mock('@nestjs/config', () => ({ ConfigService: class {} }));

describe('AuthController', () => {
  const auth = {
    login: jest.fn(),
    me: jest.fn(),
    refresh: jest.fn(),
    logout: jest.fn(),
  };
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

  it('delega me utilizando identidad', async () => {
    auth.me.mockResolvedValue({ id: 'user-1' });
    expect(await controller.me('user-1')).toEqual({
      message: 'Usuario autenticado',
      data: { id: 'user-1' },
    });
  });

  it('delega refresh usando solo refreshToken', async () => {
    auth.refresh.mockResolvedValue({
      accessToken: 'jwt2',
      refreshToken: 'rotado',
    });
    const dto = { refreshToken: 'token-anterior' };
    expect(await controller.refresh(dto)).toEqual({
      message: 'Sesión renovada',
      data: { accessToken: 'jwt2', refreshToken: 'rotado' },
    });
    expect(auth.refresh).toHaveBeenCalledWith('token-anterior');
  });

  it('logout utiliza el usuario y sesión obtenidos del JWT', async () => {
    expect(await controller.logout('user-1', 'session-1')).toEqual({
      message: 'Sesión cerrada',
    });
    expect(auth.logout).toHaveBeenCalledWith('user-1', 'session-1');
  });

  it('cubre fallbacks de metadata cuando faltan tipos en runtime', () => {
    const mockedModules = [
      '@modules/auth/service/auth.service',
      '@modules/auth/dto/login.dto',
      '@modules/auth/dto/refresh-token.dto',
    ];
    try {
      jest.isolateModules(() => {
        jest.doMock(mockedModules[0], () => ({ AuthService: undefined }));
        jest.doMock(mockedModules[1], () => ({ LoginDto: undefined }));
        jest.doMock(mockedModules[2], () => ({ RefreshTokenDto: undefined }));
        const { AuthController: ControllerWithoutMetadataTypes } =
          jest.requireActual<typeof import('./auth.controller')>(
            './auth.controller',
          );

        expect(
          new ControllerWithoutMetadataTypes(auth as never),
        ).toBeInstanceOf(ControllerWithoutMetadataTypes);
      });
    } finally {
      mockedModules.forEach((moduleName) => jest.dontMock(moduleName));
    }
  });
});
