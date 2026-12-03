import { Module } from '@nestjs/common';

import { PomodoroController } from './controller/pomodoro/pomodoro.controller';

import { PomodoroService } from './service/pomodoro/pomodoro.service';

import { DevelopmentOnlyGuard } from '../skills/guards/development-only.guard';

@Module({
  controllers: [PomodoroController],
  providers: [PomodoroService, DevelopmentOnlyGuard],
  exports: [PomodoroService],
})
export class PomodoroModule {}
