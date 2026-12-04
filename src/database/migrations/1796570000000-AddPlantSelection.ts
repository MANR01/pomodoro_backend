import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddPlantSelection1796570000000 implements MigrationInterface {
  name = 'AddPlantSelection1796570000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE public.plants
      ADD COLUMN is_selected boolean NOT NULL DEFAULT false
    `);
    await queryRunner.query(`
      UPDATE public.plants
      SET is_selected = true
      WHERE status = 'active'
    `);
    // The previous index made active synonymous with selection.
    await queryRunner.query(`
      DROP INDEX IF EXISTS public.uq_plants_one_active_per_user
    `);
    await queryRunner.query(`
      CREATE UNIQUE INDEX uq_plants_one_selected_per_user
      ON public.plants(user_id)
      WHERE is_selected = true
    `);
    // Historical plants may already exceed the species target from older credits.
    await queryRunner.query(`
      UPDATE public.plants p
      SET growth_minutes = ps.target_minutes,
          status = 'completed'
      FROM public.plant_species ps
      WHERE p.species = ps.code
        AND p.growth_minutes >= ps.target_minutes
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    // Revert only when the original one-active model can be represented.

    const rows: unknown = await queryRunner.query(`
  SELECT COUNT(*)::integer AS total
  FROM public.plants
  WHERE is_selected = true
    AND status = 'completed'
`);

    const firstRow: unknown = Array.isArray(rows) ? rows[0] : undefined;

    if (
      typeof firstRow !== 'object' ||
      firstRow === null ||
      !('total' in firstRow) ||
      typeof firstRow.total !== 'number' ||
      firstRow.total > 0
    ) {
      throw new Error(
        'No se puede revertir con una planta madura seleccionada',
      );
    }

    await queryRunner.query(
      'DROP INDEX IF EXISTS public.uq_plants_one_selected_per_user',
    );
    await queryRunner.query(`
      CREATE UNIQUE INDEX uq_plants_one_active_per_user
      ON public.plants(user_id)
      WHERE status = 'active'
    `);
    await queryRunner.query(
      'ALTER TABLE public.plants DROP COLUMN is_selected',
    );
  }
}
