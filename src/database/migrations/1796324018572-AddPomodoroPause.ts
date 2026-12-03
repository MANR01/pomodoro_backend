import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddPomodoroPause1796324018572 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    // Obtener el nombre real del enum de PostgreSQL.
    const result: unknown = await queryRunner.query(`
        SELECT format('%I.%I', n.nspname, t.typname)
          AS enum_type
        FROM pg_attribute a
        JOIN pg_class c ON c.oid = a.attrelid
        JOIN pg_namespace cn ON cn.oid = c.relnamespace
        JOIN pg_type t ON t.oid = a.atttypid
        JOIN pg_namespace n ON n.oid = t.typnamespace
        WHERE cn.nspname = 'public'
          AND c.relname = 'focus_sessions'
          AND a.attname = 'status'
          AND NOT a.attisdropped
      `);
    const rows: unknown[] = Array.isArray(result) ? result : [];
    const [row] = rows;

    if (
      rows.length !== 1 ||
      typeof row !== 'object' ||
      row === null ||
      !('enum_type' in row) ||
      typeof row.enum_type !== 'string'
    ) {
      throw new Error('No se encontró el enum de sesiones');
    }

    const enumType = row.enum_type;

    await queryRunner.query(
      `ALTER TYPE ${enumType} ADD VALUE IF NOT EXISTS 'paused'`,
    );
    await queryRunner.query(
      `ALTER TYPE ${enumType} ADD VALUE IF NOT EXISTS 'partial'`,
    );

    await queryRunner.query(`
      ALTER TABLE public.focus_sessions
        ADD COLUMN focused_seconds integer NOT NULL DEFAULT 0,
        ADD COLUMN segment_started_at timestamptz,
        ADD COLUMN paused_at timestamptz,
        ADD CONSTRAINT chk_focused_seconds_nonnegative
          CHECK (focused_seconds >= 0)
    `);

    // Las sesiones antiguas que sigan running necesitan
    // un inicio de tramo para recuperar su tiempo.
    await queryRunner.query(`
      UPDATE public.focus_sessions
      SET segment_started_at = started_at
      WHERE status = 'running'
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE public.focus_sessions
        DROP CONSTRAINT chk_focused_seconds_nonnegative,
        DROP COLUMN paused_at,
        DROP COLUMN segment_started_at,
        DROP COLUMN focused_seconds
    `);
  }
}
