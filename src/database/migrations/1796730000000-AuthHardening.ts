import { MigrationInterface, QueryRunner } from 'typeorm';

export class AuthHardening1796730000000 implements MigrationInterface {
  name = 'AuthHardening1796730000000';

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE public.users
      ADD COLUMN is_admin boolean NOT NULL DEFAULT false
    `);
    await queryRunner.query(`
      CREATE TABLE public.auth_rate_limits (
        key_hash varchar(64) PRIMARY KEY,
        attempts integer NOT NULL DEFAULT 0,
        window_started_at timestamptz NOT NULL DEFAULT now()
      )
    `);
    await queryRunner.query(`
      CREATE INDEX idx_auth_sessions_expiry
      ON public.auth_sessions(expires_at)
    `);
    await queryRunner.query(`
      CREATE INDEX idx_auth_sessions_revoked
      ON public.auth_sessions(revoked_at)
      WHERE revoked_at IS NOT NULL
    `);
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      'DROP INDEX IF EXISTS public.idx_auth_sessions_revoked',
    );
    await queryRunner.query(
      'DROP INDEX IF EXISTS public.idx_auth_sessions_expiry',
    );
    await queryRunner.query('DROP TABLE IF EXISTS public.auth_rate_limits');
    await queryRunner.query(
      'ALTER TABLE public.users DROP COLUMN IF EXISTS is_admin',
    );
  }
}
