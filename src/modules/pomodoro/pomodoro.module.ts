import { Module } from '@nestjs/common';

import { PomodoroController } from '@modules/pomodoro/controller/pomodoro.controller';

import { PomodoroService } from '@modules/pomodoro/service/pomodoro.service';

import { DevelopmentOnlyGuard } from '@modules/skills/guards/development-only.guard';

@Module({
  controllers: [PomodoroController],
  providers: [PomodoroService, DevelopmentOnlyGuard],
  exports: [PomodoroService],
})
export class PomodoroModule {}
