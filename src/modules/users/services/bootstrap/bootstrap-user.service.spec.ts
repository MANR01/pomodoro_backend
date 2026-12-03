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
