jest.mock('@nestjs/config', () => ({
  ConfigService: class ConfigService {},
}));

import { BootstrapUserService } from './bootstrap-user.service';

describe('BootstrapUserService', () => {
  const configValues: Record<string, string> = {
    NODE_ENV: 'development',
    BOOTSTRAP_USER_ENABLED: 'true',
    BOOTSTRAP_USER_EMAIL: 'demo@example.com',
    BOOTSTRAP_USER_NAME: 'Demo',
    BOOTSTRAP_USER_PASSWORD: 'safe-test-password',
  };
  const config = { get: jest.fn((key: string) => configValues[key]) };
  const repo = { findOneBy: jest.fn(), createQueryBuilder: jest.fn() };
  const dataSource = { getRepository: () => repo };
  const service = new BootstrapUserService(
    config as never,
    dataSource as never,
  );
  beforeEach(() => {
    jest.clearAllMocks();
    configValues.BOOTSTRAP_USER_ENABLED = 'true';
    configValues.NODE_ENV = 'development';
  });

  it('does nothing when disabled', async () => {
    configValues.BOOTSTRAP_USER_ENABLED = 'false';
    await service.onApplicationBootstrap();
    expect(repo.findOneBy).not.toHaveBeenCalled();
  });
  it('does not overwrite an existing user', async () => {
    repo.findOneBy.mockResolvedValue({ id: 'existing' });
    await service.onApplicationBootstrap();
    expect(repo.createQueryBuilder).not.toHaveBeenCalled();
  });
  it('refuses to seed in production', async () => {
    configValues.NODE_ENV = 'production';
    await expect(service.onApplicationBootstrap()).rejects.toThrow(
      'solo está permitido',
    );
  });
});

describe('BootstrapUserService - inserción y configuración', () => {
  const values: Record<string, string> = {
    NODE_ENV: 'development',
    BOOTSTRAP_USER_ENABLED: 'true',
    BOOTSTRAP_USER_EMAIL: ' NEW@EXAMPLE.COM ',
    BOOTSTRAP_USER_NAME: ' Bootstrap ',
    BOOTSTRAP_USER_PASSWORD: 'valid-password-12',
  };
  const config = { get: jest.fn((key: string) => values[key]) };
  const builder = {
    insert: jest.fn().mockReturnThis(),
    into: jest.fn().mockReturnThis(),
    values: jest.fn().mockReturnThis(),
    orIgnore: jest.fn().mockReturnThis(),
    execute: jest.fn(),
  };
  const repo = {
    findOneBy: jest.fn(),
    createQueryBuilder: jest.fn(() => builder),
  };
  const service = new BootstrapUserService(
    config as never,
    { getRepository: () => repo } as never,
  );
  beforeEach(() => {
    jest.clearAllMocks();
    values.BOOTSTRAP_USER_EMAIL = ' NEW@EXAMPLE.COM ';
    values.BOOTSTRAP_USER_NAME = ' Bootstrap ';
    values.BOOTSTRAP_USER_PASSWORD = 'valid-password-12';
    repo.findOneBy.mockResolvedValue(null);
    builder.execute.mockResolvedValue({ identifiers: [{ id: 'created' }] });
  });
  it('inserta usuario bootstrap cuando no existe', async () => {
    await service.onApplicationBootstrap();
    expect(repo.findOneBy).toHaveBeenCalledWith({ email: 'new@example.com' });
    expect(builder.values).toHaveBeenCalledWith(
      expect.objectContaining({
        name: 'Bootstrap',
        email: 'new@example.com',
        isActive: true,
      }),
    );
    const inserted: unknown = (
      builder.values.mock.calls as unknown[][]
    )[0]?.[0];
    expect(typeof (inserted as { passwordHash?: unknown }).passwordHash).toBe(
      'string',
    );
    expect(builder.orIgnore).toHaveBeenCalled();
  });
  it('acepta conflicto de inserción sin sobrescribir usuario', async () => {
    builder.execute.mockResolvedValue({ identifiers: [] });
    await expect(service.onApplicationBootstrap()).resolves.toBeUndefined();
  });
  it.each([
    ['BOOTSTRAP_USER_EMAIL', 'invalid-email'],
    ['BOOTSTRAP_USER_NAME', ' '],
    ['BOOTSTRAP_USER_NAME', 'x'.repeat(121)],
    ['BOOTSTRAP_USER_PASSWORD', 'short'],
    ['BOOTSTRAP_USER_PASSWORD', 'x'.repeat(73)],
  ])('rechaza configuración inválida en %s', async (key, value) => {
    const keyName = String(key);
    const previousValue = values[keyName];
    values[keyName] = String(value);
    try {
      await expect(service.onApplicationBootstrap()).rejects.toThrow(
        'Bootstrap inválido',
      );
      expect(repo.findOneBy).not.toHaveBeenCalled();
    } finally {
      values[keyName] = previousValue;
    }
  });
});
