import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddDormantPlantStatus1796490000000 implements MigrationInterface {
  name = 'AddDormantPlantStatus1796490000000';

  // A separate migration from Garden: PostgreSQL must commit the new enum value
  // before the application may write status='dormant'.
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      "ALTER TYPE public.plant_status ADD VALUE IF NOT EXISTS 'dormant'",
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    // Recreating an enum requires rewriting the status column. Fail clearly if
    // it would destroy dormant records.
    const rows: unknown = await queryRunner.query(
      "SELECT COUNT(*)::integer AS total FROM public.plants WHERE status = 'dormant'",
    );
    const firstRow: unknown = Array.isArray(rows) ? rows[0] : undefined;
    if (
      typeof firstRow !== 'object' ||
      firstRow === null ||
      !('total' in firstRow) ||
      typeof firstRow.total !== 'number' ||
      firstRow.total > 0
    ) {
      throw new Error('No se puede revertir: hay plantas en espera (dormant)');
    }
    await queryRunner.query(
      'ALTER TABLE public.plants ALTER COLUMN status DROP DEFAULT',
    );
    await queryRunner.query(
      'ALTER TYPE public.plant_status RENAME TO plant_status_with_dormant',
    );
    await queryRunner.query(
      "CREATE TYPE public.plant_status AS ENUM ('active', 'completed')",
    );
    await queryRunner.query(`
      ALTER TABLE public.plants ALTER COLUMN status
      TYPE public.plant_status USING status::text::public.plant_status
    `);
    await queryRunner.query(
      "ALTER TABLE public.plants ALTER COLUMN status SET DEFAULT 'active'",
    );
    await queryRunner.query('DROP TYPE public.plant_status_with_dormant');
  }
}
