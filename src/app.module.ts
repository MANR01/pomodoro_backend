import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ConfigModule, ConfigService } from '@nestjs/config';

import { AppController } from './app.controller';

import { AppService } from './app.service';

import { SkillsModule } from '@modules/skills/skills.module';
import { UsersModule } from '@modules/users/users.module';
import { PomodoroModule } from '@modules/pomodoro/pomodoro.module';
import { GardenModule } from '@modules/garden/garden.module';
import { StatsModule } from '@modules/stats/stats.module';
import { AuthModule } from '@modules/auth/auth.module';

import { User } from '@database/entities/user.entity';
import { Skill } from '@database/entities/skill.entity';
import { Plant } from '@database/entities/plant.entity';
import { FocusSession } from '@database/entities/focus-session.entity';
import { PlantSpecies } from '@database/entities/plant-species.entity';
import { AuthSession } from '@database/entities/auth-session.entity';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    TypeOrmModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        type: 'postgres' as const,
        host: config.get<string>('DB_HOST', '127.0.0.1'),
        port: Number(
          config.get<string>('DB_PORT') ??
            config.get<string>('POSTGRES_PORT', '5432'),
        ),
        username:
          config.get<string>('DB_USERNAME') ??
          config.get<string>('POSTGRES_USER', 'pomodoro'),
        password:
          config.get<string>('DB_PASSWORD') ??
          config.get<string>('POSTGRES_PASSWORD'),
        database:
          config.get<string>('DB_DATABASE') ??
          config.get<string>('POSTGRES_DB', 'pomodoro'),
        entities: [User, Skill, Plant, FocusSession, PlantSpecies, AuthSession],
        synchronize: false,
      }),
    }),
    SkillsModule,
    UsersModule,
    PomodoroModule,
    GardenModule,
    StatsModule,
    AuthModule,
  ],
  controllers: [AppController],
  providers: [AppService],
})
export class AppModule {}
