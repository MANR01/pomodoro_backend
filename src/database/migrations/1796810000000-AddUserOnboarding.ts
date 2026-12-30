import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddUserOnboarding1796810000000 implements MigrationInterface {
  name = 'AddUserOnboarding1796810000000';

  async up(queryRunner: QueryRunner): Promise<void> {
    // Las cuentas preexistentes quedan omitidas: no interrumpir usuarios actuales.
    await queryRunner.query(`
      ALTER TABLE public.users
      ADD COLUMN onboarding_status varchar(12) NOT NULL DEFAULT 'skipped',
      ADD CONSTRAINT chk_users_onboarding_status
      CHECK (onboarding_status IN ('pending', 'completed', 'skipped'))
    `);
    // Todas las cuentas creadas a partir de esta migración quedan pendientes,
    // ya sean públicas o creadas desde Administración.
    await queryRunner.query(`
      ALTER TABLE public.users
      ALTER COLUMN onboarding_status SET DEFAULT 'pending'
    `);
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE public.users
      DROP CONSTRAINT chk_users_onboarding_status,
      DROP COLUMN onboarding_status
    `);
  }
}
