import { AuthModule } from '@modules/auth/auth.module';
import { MyPomodoroController } from '@modules/pomodoro/controller/my-pomodoro.controller';
import { Module } from '@nestjs/common';

import { PomodoroService } from '@modules/pomodoro/service/pomodoro.service';

@Module({
  imports: [AuthModule],
  controllers: [MyPomodoroController],
  providers: [PomodoroService],
  exports: [PomodoroService],
})
export class PomodoroModule {}
