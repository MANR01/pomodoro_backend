import { QueryRunner } from 'typeorm';
import { AddUserOnboarding1796810000000 } from './1796810000000-AddUserOnboarding';

describe('AddUserOnboarding1796810000000', () => {
  const query = jest.fn().mockResolvedValue(undefined);
  const runner = { query } as unknown as QueryRunner;
  const migration = new AddUserOnboarding1796810000000();

  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('preserva las cuentas existentes como skipped y las nuevas como pending', async () => {
    await migration.up(runner);
    expect(query).toHaveBeenNthCalledWith(
      1,
      expect.stringContaining("DEFAULT 'skipped'"),
    );
    expect(query).toHaveBeenNthCalledWith(
      1,
      expect.stringContaining(
        "CHECK (onboarding_status IN ('pending', 'completed', 'skipped'))",
      ),
    );
    expect(query).toHaveBeenNthCalledWith(
      2,
      expect.stringContaining("SET DEFAULT 'pending'"),
    );
  });

  it('retira únicamente la restricción y columna añadidas', async () => {
    await migration.down(runner);
    expect(query).toHaveBeenCalledWith(
      expect.stringContaining('DROP CONSTRAINT chk_users_onboarding_status'),
    );
    expect(query).toHaveBeenCalledWith(
      expect.stringContaining('DROP COLUMN onboarding_status'),
    );
  });
});
