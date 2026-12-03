jest.mock('../../skills/guards/development-only.guard', () => ({
  DevelopmentOnlyGuard: class DevelopmentOnlyGuard {},
}));

import { UsersController } from './users.controller';

describe('UsersController', () => {
  it('delegates user listing to the service', async () => {
    const userList = [{ id: 'u1', name: 'Demo' }];
    const users = { findAll: jest.fn().mockResolvedValue(userList) };
    const controller = new UsersController(users as never);
    await expect(controller.findAll()).resolves.toEqual({
      message: 'Usuarios encontrados',
      data: userList,
    });
    expect(users.findAll).toHaveBeenCalledTimes(1);
  });
});
