import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddGardenSpeciesAndSkill1796403532972 implements MigrationInterface {
  name = 'AddGardenSpeciesAndSkill1796403532972';

  public async up(queryRunner: QueryRunner): Promise<void> {
    // Fail explicitly rather than guess which skill owns a legacy plant.
    await queryRunner.query(`
      DO $$
      BEGIN
        IF EXISTS (
          SELECT 1
          FROM public.plants p
          LEFT JOIN public.focus_sessions fs ON fs.plant_id = p.id
          GROUP BY p.id
          HAVING COUNT(DISTINCT fs.skill_id) <> 1
             OR COUNT(*) FILTER (WHERE fs.user_id IS DISTINCT FROM p.user_id) > 0
        ) THEN
          RAISE EXCEPTION 'Garden migration: a legacy plant has no unique skill or has sessions owned by a different user. Review plants and focus_sessions first.';
        END IF;
      END $$;
    `);

    await queryRunner.query(`
      CREATE TABLE public.plant_species (
        code varchar(60) PRIMARY KEY,
        name varchar(100) NOT NULL,
        description text,
        target_minutes integer NOT NULL CHECK (target_minutes > 0),
        is_active boolean NOT NULL DEFAULT true,
        sort_order integer NOT NULL DEFAULT 0
      )
    `);

    // 'basic' exists only to preserve older plants; don't show it in the picker.
    await queryRunner.query(`
      INSERT INTO public.plant_species
        (code, name, description, target_minutes, is_active, sort_order)
      VALUES
        ('basic', 'Planta inicial', 'Especie heredada de las pruebas', 100, false, 0),
        ('sunflower', 'Girasol', 'Crecimiento rápido', 120, true, 1),
        ('lavender', 'Lavanda', 'Planta aromática', 180, true, 2),
        ('cactus', 'Cactus', 'Cultivo resistente', 240, true, 3),
        ('bonsai', 'Bonsái', 'Cultivo prolongado', 360, true, 4),
        ('oak', 'Roble', 'Árbol de largo crecimiento', 480, true, 5),
        ('tulip', 'Tulipán', 'Flor de primavera', 150, true, 6),
        ('bamboo', 'Bambú', 'Crecimiento flexible', 210, true, 7),
        ('orchid', 'Orquídea', 'Flor delicada', 300, true, 8),
        ('pine', 'Pino', 'Árbol perenne', 420, true, 9),
        ('cherry', 'Cerezo', 'Árbol de floración', 540, true, 10)
    `);

    await queryRunner.query(`
      ALTER TABLE public.plants ADD COLUMN skill_id uuid
    `);

    // All historical sessions for a plant must reference the same skill.
    await queryRunner.query(`
      UPDATE public.plants p
      SET skill_id = (
        SELECT MIN(fs.skill_id::text)::uuid
        FROM public.focus_sessions fs
        WHERE fs.plant_id = p.id
      )
    `);

    // These checks protect against bad legacy data and avoid silent reassignment.
    await queryRunner.query(`
      DO $$
      BEGIN
        IF EXISTS (SELECT 1 FROM public.plants WHERE skill_id IS NULL) THEN
          RAISE EXCEPTION 'Garden migration: some existing plants have no associated skill.';
        END IF;
        IF EXISTS (
          SELECT 1 FROM public.plants p
          LEFT JOIN public.skills s ON s.id = p.skill_id
          WHERE s.id IS NULL OR s.user_id <> p.user_id
        ) THEN
          RAISE EXCEPTION 'Garden migration: plant skill does not belong to the same user.';
        END IF;
        IF EXISTS (
          SELECT 1 FROM public.plants
          GROUP BY user_id, skill_id HAVING COUNT(*) > 1
        ) THEN
          RAISE EXCEPTION 'Garden migration: duplicate plants assigned to a single skill.';
        END IF;
        IF EXISTS (
          SELECT 1 FROM public.plants
          GROUP BY user_id, species HAVING COUNT(*) > 1
        ) THEN
          RAISE EXCEPTION 'Garden migration: user has repeated species.';
        END IF;
        IF EXISTS (
          SELECT 1 FROM public.plants p
          LEFT JOIN public.plant_species sp ON sp.code = p.species
          WHERE sp.code IS NULL
        ) THEN
          RAISE EXCEPTION 'Garden migration: an existing species is missing from the catalog.';
        END IF;
      END $$;
    `);

    // One permanent plant per skill; new records must always have a skill.
    await queryRunner.query(`
      ALTER TABLE public.plants ALTER COLUMN skill_id SET NOT NULL
    `);
    await queryRunner.query(`
      ALTER TABLE public.plants
      ADD CONSTRAINT fk_plants_skill
      FOREIGN KEY (skill_id) REFERENCES public.skills(id) ON DELETE RESTRICT
    `);
    await queryRunner.query(`
      ALTER TABLE public.plants
      ADD CONSTRAINT fk_plants_species
      FOREIGN KEY (species) REFERENCES public.plant_species(code) ON DELETE RESTRICT
    `);
    await queryRunner.query(`
      CREATE UNIQUE INDEX uq_plants_user_skill
      ON public.plants (user_id, skill_id)
    `);
    await queryRunner.query(`
      CREATE UNIQUE INDEX uq_plants_user_species
      ON public.plants (user_id, species)
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      'DROP INDEX IF EXISTS public.uq_plants_user_species',
    );
    await queryRunner.query('DROP INDEX IF EXISTS public.uq_plants_user_skill');
    await queryRunner.query(
      'ALTER TABLE public.plants DROP CONSTRAINT IF EXISTS fk_plants_species',
    );
    await queryRunner.query(
      'ALTER TABLE public.plants DROP CONSTRAINT IF EXISTS fk_plants_skill',
    );
    await queryRunner.query(
      'ALTER TABLE public.plants DROP COLUMN IF EXISTS skill_id',
    );
    await queryRunner.query('DROP TABLE IF EXISTS public.plant_species');
  }
}
