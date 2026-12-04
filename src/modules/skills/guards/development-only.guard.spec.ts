// @nestjs/config is ESM in this dependency version; mock it before loading the guard.
jest.mock('@nestjs/config', () => ({
  ConfigService: class ConfigService {},
}));

import { ForbiddenException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { DevelopmentOnlyGuard } from './development-only.guard';

describe('DevelopmentOnlyGuard', () => {
  const config = { get: jest.fn() };
  const guard = new DevelopmentOnlyGuard(config as unknown as ConfigService);
  beforeEach(() => jest.clearAllMocks());
  it('autoriza únicamente development', () => {
    config.get.mockReturnValue('development');
    expect(guard.canActivate()).toBe(true);
    expect(config.get).toHaveBeenCalledWith('NODE_ENV');
  });
  it.each(['production', 'test', undefined])('deniega %s', (env) => {
    config.get.mockReturnValue(env);
    expect(() => guard.canActivate()).toThrow(ForbiddenException);
  });
});
