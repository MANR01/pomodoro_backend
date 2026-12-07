import { AuthModule } from '@modules/auth/auth.module';
import { MyPomodoroController } from '@modules/pomodoro/controller/my-pomodoro.controller';
import { Module } from '@nestjs/common';

import { PomodoroController } from '@modules/pomodoro/controller/pomodoro.controller';

import { PomodoroService } from '@modules/pomodoro/service/pomodoro.service';

import { DevelopmentOnlyGuard } from '@modules/skills/guards/development-only.guard';

@Module({
  imports: [AuthModule],
  controllers: [PomodoroController, MyPomodoroController],
  providers: [PomodoroService, DevelopmentOnlyGuard],
  exports: [PomodoroService],
})
export class PomodoroModule {}
