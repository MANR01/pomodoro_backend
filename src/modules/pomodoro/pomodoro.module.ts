import { AuthModule } from '@modules/auth/auth.module';

import { PomodoroController } from '@modules/pomodoro/controller/pomodoro.controller';

import { Module } from '@nestjs/common';

import { PomodoroService } from '@modules/pomodoro/service/pomodoro.service';

@Module({
  imports: [AuthModule],
  controllers: [PomodoroController],
  providers: [PomodoroService],
  exports: [PomodoroService],
})
export class PomodoroModule {}
