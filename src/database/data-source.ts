import 'dotenv/config';
import 'reflect-metadata';

import { DataSource } from 'typeorm';

import { User } from '@database/entities/user.entity';
import { Skill } from '@database/entities/skill.entity';
import { Plant } from '@database/entities/plant.entity';
import { FocusSession } from '@database/entities/focus-session.entity';
import { PlantSpecies } from '@database/entities/plant-species.entity';
import { AuthSession } from '@database/entities/auth-session.entity';

import { InitialSchema1795730000000 } from '@database/migrations/1795730000000-InitialSchema';
import { AddPomodoroPause1796324018572 } from '@database/migrations/1796324018572-AddPomodoroPause';
import { AddPomodoroActiveIndex1796324111981 } from '@database/migrations/1796324111981-AddPomodoroActiveIndex';
import { AddGardenSpeciesAndSkill1796403532972 } from '@database/migrations/1796403532972-AddGardenSpeciesAndSkill';
import { AddDormantPlantStatus1796490000000 } from '@database/migrations/1796490000000-AddDormantPlantStatus';
import { AddPlantSelection1796570000000 } from '@database/migrations/1796570000000-AddPlantSelection';
import { AddAuthSessions1796650000000 } from '@database/migrations/1796650000000-AddAuthSessions';
import { AuthHardening1796730000000 } from '@database/migrations/1796730000000-AuthHardening';

import { AddUserOnboarding1796810000000 } from '@database/migrations/1796810000000-AddUserOnboarding';

export const AppDataSource = new DataSource({
  type: 'postgres',
  host: process.env.DB_HOST ?? '127.0.0.1',
  port: Number(process.env.DB_PORT ?? process.env.POSTGRES_PORT ?? 5432),
  username: process.env.DB_USERNAME ?? process.env.POSTGRES_USER ?? 'pomodoro',
  password: process.env.DB_PASSWORD ?? process.env.POSTGRES_PASSWORD,
  database: process.env.DB_DATABASE ?? process.env.POSTGRES_DB ?? 'pomodoro',
  entities: [User, Skill, Plant, FocusSession, PlantSpecies, AuthSession],
  migrations: [
    InitialSchema1795730000000,
    AddPomodoroPause1796324018572,
    AddPomodoroActiveIndex1796324111981,
    AddGardenSpeciesAndSkill1796403532972,
    AddDormantPlantStatus1796490000000,
    AddPlantSelection1796570000000,
    AddAuthSessions1796650000000,
    AuthHardening1796730000000,
    AddUserOnboarding1796810000000,
  ],
  migrationsTransactionMode: 'each',
  synchronize: false,
});
