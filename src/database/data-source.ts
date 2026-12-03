import 'dotenv/config';
import 'reflect-metadata';

import { DataSource } from 'typeorm';

import { User } from './entities/user.entity';
import { Skill } from './entities/skill.entity';
import { Plant } from './entities/plant.entity';
import { FocusSession } from './entities/focus-session.entity';

import { InitialSchema1795730000000 } from './migrations/1795730000000-InitialSchema';
import { AddPomodoroPause1796324018572 } from './migrations/1796324018572-AddPomodoroPause';
import { AddPomodoroActiveIndex1796324111981 } from './migrations/1796324111981-AddPomodoroActiveIndex';

export const AppDataSource = new DataSource({
  type: 'postgres',
  host: process.env.DB_HOST ?? '127.0.0.1',
  port: Number(process.env.DB_PORT ?? process.env.POSTGRES_PORT ?? 5432),
  username: process.env.DB_USERNAME ?? process.env.POSTGRES_USER ?? 'pomodoro',
  password: process.env.DB_PASSWORD ?? process.env.POSTGRES_PASSWORD,
  database: process.env.DB_DATABASE ?? process.env.POSTGRES_DB ?? 'pomodoro',
  entities: [User, Skill, Plant, FocusSession],
  migrations: [
    InitialSchema1795730000000,
    AddPomodoroPause1796324018572,
    AddPomodoroActiveIndex1796324111981,
  ],
  migrationsTransactionMode: 'each',
  synchronize: false,
});
