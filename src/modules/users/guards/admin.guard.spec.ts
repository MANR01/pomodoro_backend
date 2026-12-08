import { ForbiddenException } from '@nestjs/common';
import { AdminGuard } from './admin.guard';

describe('AdminGuard', () => {
  const repo = { findOneBy: jest.fn() };
  const guard = new AdminGuard({ getRepository: () => repo } as never);
  let user: { id?: string } | undefined = { id: 'u1' };
  const context = { switchToHttp: () => ({ getRequest: () => ({ user }) }) };
  beforeEach(() => {
    jest.clearAllMocks();
    user = { id: 'u1' };
    repo.findOneBy.mockResolvedValue({ isActive: true, isAdmin: true });
  });
  it('permite administrador activo', async () => {
    await expect(guard.canActivate(context as never)).resolves.toBe(true);
  });
  it('rechaza sin identidad', async () => {
    user = undefined;
    await expect(guard.canActivate(context as never)).rejects.toBeInstanceOf(
      ForbiddenException,
    );
  });
  it('rechaza usuario normal, inactivo e inexistente', async () => {
    for (const value of [
      { isActive: true, isAdmin: false },
      { isActive: false, isAdmin: true },
      null,
    ]) {
      repo.findOneBy.mockResolvedValueOnce(value);
      await expect(guard.canActivate(context as never)).rejects.toBeInstanceOf(
        ForbiddenException,
      );
    }
  });
});
