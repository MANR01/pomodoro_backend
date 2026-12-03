import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddPomodoroActiveIndex1796324111981 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
  CREATE UNIQUE INDEX ux_focus_sessions_one_active
  ON public.focus_sessions (user_id)
  WHERE status IN ('running', 'paused')
`);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
  DROP INDEX IF EXISTS public.ux_focus_sessions_one_active
`);
  }
}
