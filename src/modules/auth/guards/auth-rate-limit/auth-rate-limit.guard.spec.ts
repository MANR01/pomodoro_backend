import { HttpException } from '@nestjs/common';
import { AuthRateLimitGuard } from '@modules/auth/guards/auth-rate-limit/auth-rate-limit.guard';

describe('AuthRateLimitGuard', () => {
  const source = {
    query:
      jest.fn<
        (...args: [string, unknown[]]) => Promise<Array<{ attempts: number }>>
      >(),
  };
  const guard = new AuthRateLimitGuard(source as never);
  const request = {
    path: '/api/auth/login',
    ip: '127.0.0.1',
    body: { email: ' ANA@EXAMPLE.COM ' },
    socket: { remoteAddress: '127.0.0.1' },
  };
  const context = { switchToHttp: () => ({ getRequest: () => request }) };
  beforeEach(() => {
    jest.clearAllMocks();
    request.path = '/api/auth/login';
    source.query.mockResolvedValue([{ attempts: 1 }]);
  });
  it('limita por IP y correo normalizado', async () => {
    await expect(guard.canActivate(context as never)).resolves.toBe(true);
    expect(source.query).toHaveBeenCalledTimes(2);
    expect(source.query).toHaveBeenNthCalledWith(1, expect.any(String), [
      expect.stringMatching(/^[0-9a-f]{64}$/),
      900,
    ]);
    expect(source.query).toHaveBeenNthCalledWith(2, expect.any(String), [
      expect.stringMatching(/^[0-9a-f]{64}$/),
      900,
    ]);
  });
  it('rechaza intentos excesivos', async () => {
    source.query.mockResolvedValueOnce([{ attempts: 31 }]);
    await expect(guard.canActivate(context as never)).rejects.toMatchObject({
      status: 429,
    });
  });
  it('limita registro por IP en ventana de una hora', async () => {
    request.path = '/api/auth/register';
    await guard.canActivate(context as never);
    expect(source.query).toHaveBeenCalledTimes(1);
    expect(source.query).toHaveBeenNthCalledWith(1, expect.any(String), [
      expect.stringMatching(/^[0-9a-f]{64}$/),
      3600,
    ]);
  });
  it('falla cerrado cuando no obtiene contador', async () => {
    source.query.mockResolvedValueOnce([]);
    await expect(guard.canActivate(context as never)).rejects.toBeInstanceOf(
      HttpException,
    );
  });
});
