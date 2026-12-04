import {
  Body,
  Controller,
  Get,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Post,
  UseGuards,
} from '@nestjs/common';

import { ApiOperation, ApiParam, ApiTags } from '@nestjs/swagger';

import { DevelopmentOnlyGuard } from '@modules/skills/guards/development-only.guard';

import { StartPomodoroDto } from '@modules/pomodoro/dto/pomodoro.dto';

import { PomodoroService } from '@modules/pomodoro/service/pomodoro.service';

import { SessionStatus } from '@database/enum/sesion-status';

@ApiTags('Pomodoro')
@ApiParam({
  name: 'userId',
  format: 'uuid',
  description: 'UUID del usuario de prueba',
})
@UseGuards(DevelopmentOnlyGuard)
@Controller('dev/pomodoro/:userId')
export class PomodoroController {
  constructor(private readonly pomodoroService: PomodoroService) {}

  @Post('start')
  @ApiOperation({ summary: 'Iniciar un Pomodoro' })
  async start(
    @Param('userId', ParseUUIDPipe) userId: string,
    @Body() dto: StartPomodoroDto,
  ) {
    const data = await this.pomodoroService.start(userId, dto);

    return { message: 'Pomodoro iniciado', data };
  }

  @Get('active')
  @ApiOperation({
    summary: 'Consultar sesión Pomodoro activa',
  })
  async active(@Param('userId', ParseUUIDPipe) userId: string) {
    const data = await this.pomodoroService.getActive(userId);

    if (!data) {
      return {
        message: 'No hay una sesión Pomodoro activa',
        data: {
          state: 'idle',
          session: null,
          remainingSeconds: 0,
          pauseRemainingSeconds: null,
          recommendedBreakMinutes: null,
        },
      };
    }

    if ('lastSettledSession' in data && data.lastSettledSession) {
      const status = data.lastSettledSession.status;

      const message =
        status === SessionStatus.COMPLETED
          ? 'Pomodoro completado. Es momento de descansar.'
          : status === SessionStatus.PARTIAL
            ? 'Sesión finalizada parcialmente.'
            : 'La sesión ha finalizado sin acreditar minutos.';

      return {
        message,
        data: {
          ...data,
          state: status,
        },
      };
    }

    return {
      message:
        data.session?.status === SessionStatus.PAUSED
          ? 'Pomodoro pausado'
          : 'Pomodoro en ejecución',
      data: {
        ...data,
        state: data.session?.status,
      },
    };
  }

  @Get('history')
  @ApiOperation({ summary: 'Consultar historial Pomodoro' })
  async history(@Param('userId', ParseUUIDPipe) userId: string) {
    const data = await this.pomodoroService.history(userId);
    return { message: 'Historial de sesiones', data };
  }

  // @Post(':sessionId/complete')
  // @HttpCode(200)
  // @ApiOperation({ summary: 'Completar un Pomodoro' })
  // @ApiParam({ name: 'sessionId', format: 'uuid' })
  // async complete(
  //   @Param('userId', ParseUUIDPipe) userId: string,
  //   @Param('sessionId', ParseUUIDPipe) sessionId: string,
  // ) {
  //   const data = await this.pomodoroService.complete(userId, sessionId);

  //   return { message: 'Pomodoro completado', data };
  // }

  @Post(':sessionId/cancel')
  @HttpCode(200)
  @ApiOperation({ summary: 'Cancelar un Pomodoro' })
  @ApiParam({ name: 'sessionId', format: 'uuid' })
  async cancel(
    @Param('userId', ParseUUIDPipe) userId: string,
    @Param('sessionId', ParseUUIDPipe) sessionId: string,
  ) {
    const data = await this.pomodoroService.cancel(userId, sessionId);

    return { message: 'Pomodoro cancelado', data };
  }

  @Post(':sessionId/pause')
  @HttpCode(200)
  @ApiOperation({ summary: 'Pausar una sesión Pomodoro' })
  @ApiParam({ name: 'sessionId', format: 'uuid' })
  async pause(
    @Param('userId', ParseUUIDPipe) userId: string,
    @Param('sessionId', ParseUUIDPipe) sessionId: string,
  ) {
    const data = await this.pomodoroService.pause(userId, sessionId);

    return { message: 'Pomodoro pausado', data };
  }

  @Post(':sessionId/resume')
  @HttpCode(200)
  @ApiOperation({ summary: 'Reanudar una sesión Pomodoro' })
  @ApiParam({ name: 'sessionId', format: 'uuid' })
  async resume(
    @Param('userId', ParseUUIDPipe) userId: string,
    @Param('sessionId', ParseUUIDPipe) sessionId: string,
  ) {
    const data = await this.pomodoroService.resume(userId, sessionId);

    return { message: 'Pomodoro reanudado', data };
  }

  @Post(':sessionId/finish')
  @HttpCode(200)
  @ApiOperation({ summary: 'Finalizar y acreditar tiempo parcial' })
  @ApiParam({ name: 'sessionId', format: 'uuid' })
  async finish(
    @Param('userId', ParseUUIDPipe) userId: string,
    @Param('sessionId', ParseUUIDPipe) sessionId: string,
  ) {
    const data = await this.pomodoroService.finishEarly(userId, sessionId);

    return { message: 'Sesión finalizada', data };
  }
}
