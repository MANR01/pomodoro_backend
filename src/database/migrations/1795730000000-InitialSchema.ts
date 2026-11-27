import { MigrationInterface, QueryRunner } from 'typeorm';

export class InitialSchema1795730000000 implements MigrationInterface {
  name = 'InitialSchema1795730000000';
  public async up(q: QueryRunner): Promise<void> {
    await q.query('CREATE EXTENSION IF NOT EXISTS "pgcrypto"');
    await q.query("CREATE TYPE plant_status AS ENUM ('active', 'completed')");
    await q.query(
      "CREATE TYPE focus_session_status AS ENUM ('running', 'completed', 'cancelled')",
    );
    await q.query(`CREATE TABLE users (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      name varchar(120) NOT NULL,
      email varchar(254) NOT NULL UNIQUE,
      password_hash varchar(255) NOT NULL,
      is_active boolean NOT NULL DEFAULT true,
      created_at timestamptz NOT NULL DEFAULT now(),
      updated_at timestamptz NOT NULL DEFAULT now()
    )`);
    await q.query(`CREATE TABLE skills (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      name varchar(80) NOT NULL,
      description varchar(300),
      archived_at timestamptz,
      created_at timestamptz NOT NULL DEFAULT now(),
      updated_at timestamptz NOT NULL DEFAULT now()
    )`);
    await q.query(
      'CREATE UNIQUE INDEX uq_skills_user_name_active ON skills (user_id, name) WHERE archived_at IS NULL',
    );
    await q.query(`CREATE TABLE plants (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      species varchar(60) NOT NULL DEFAULT 'basic',
      status plant_status NOT NULL DEFAULT 'active',
      growth_minutes integer NOT NULL DEFAULT 0 CHECK (growth_minutes >= 0),
      created_at timestamptz NOT NULL DEFAULT now(),
      updated_at timestamptz NOT NULL DEFAULT now()
    )`);
    await q.query(
      "CREATE UNIQUE INDEX uq_plants_one_active_per_user ON plants(user_id) WHERE status = 'active'",
    );
    await q.query(`CREATE TABLE focus_sessions (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      skill_id uuid NOT NULL REFERENCES skills(id) ON DELETE RESTRICT,
      plant_id uuid NOT NULL REFERENCES plants(id) ON DELETE RESTRICT,
      status focus_session_status NOT NULL DEFAULT 'running',
      planned_minutes integer NOT NULL DEFAULT 25 CHECK (planned_minutes > 0),
      credited_minutes integer NOT NULL DEFAULT 0 CHECK (credited_minutes >= 0),
      started_at timestamptz NOT NULL,
      ends_at timestamptz NOT NULL,
      finished_at timestamptz,
      created_at timestamptz NOT NULL DEFAULT now(),
      CONSTRAINT valid_session_time CHECK (ends_at > started_at),
      CONSTRAINT valid_credited_time CHECK (credited_minutes <= planned_minutes)
    )`);
    await q.query(
      'CREATE INDEX idx_focus_sessions_user_started ON focus_sessions(user_id, started_at)',
    );
    await q.query(
      "CREATE UNIQUE INDEX uq_focus_sessions_one_running_per_user ON focus_sessions(user_id) WHERE status = 'running'",
    );
  }
  public async down(q: QueryRunner): Promise<void> {
    await q.query('DROP TABLE focus_sessions');
    await q.query('DROP TABLE plants');
    await q.query('DROP TABLE skills');
    await q.query('DROP TABLE users');
    await q.query('DROP TYPE focus_session_status');
    await q.query('DROP TYPE plant_status');
  }
}
