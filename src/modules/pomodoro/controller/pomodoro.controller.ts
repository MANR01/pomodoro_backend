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
import {
  ApiBearerAuth,
  ApiCookieAuth,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';

import { JwtAuthGuard } from '@app/modules/auth/guards/jwt-auth/jwt-auth.guard';

import { CurrentUserId } from '@modules/auth/decorators/current-user-id.decorator';

import { StartPomodoroDto } from '@modules/pomodoro/dto/pomodoro.dto';

import { PomodoroService } from '@modules/pomodoro/service/pomodoro.service';

import { SessionStatus } from '@database/enum/sesion-status';

@ApiTags('Pomodoro')
@ApiBearerAuth('access-token')
@ApiCookieAuth('browser-cookie')
@UseGuards(JwtAuthGuard)
@Controller('pomodoro')
export class PomodoroController {
  constructor(private readonly pomodoro: PomodoroService) {}

  @Post('start')
  @ApiOperation({ summary: 'Iniciar sesión Pomodoro' })
  async start(@CurrentUserId() userId: string, @Body() dto: StartPomodoroDto) {
    return {
      message: 'Pomodoro iniciado',
      data: await this.pomodoro.start(userId, dto),
    };
  }

  @Get('active')
  @ApiOperation({ summary: 'Obtener sesión Pomodoro activa' })
  async active(@CurrentUserId() userId: string) {
    const data = await this.pomodoro.getActive(userId);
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
      return { message, data: { ...data, state: status } };
    }
    return {
      message:
        data.session?.status === SessionStatus.PAUSED
          ? 'Pomodoro pausado'
          : 'Pomodoro en ejecución',
      data: { ...data, state: data.session?.status },
    };
  }

  @Get('history')
  @ApiOperation({ summary: 'Obtener historial de sesiones Pomodoro' })
  async history(@CurrentUserId() userId: string) {
    return {
      message: 'Historial de sesiones',
      data: await this.pomodoro.history(userId),
    };
  }

  @Post(':sessionId/cancel')
  @ApiOperation({ summary: 'Cancelar sesión Pomodoro activa' })
  @HttpCode(200)
  async cancel(
    @CurrentUserId() userId: string,
    @Param('sessionId', ParseUUIDPipe) sessionId: string,
  ) {
    return {
      message: 'Pomodoro cancelado',
      data: await this.pomodoro.cancel(userId, sessionId),
    };
  }

  @Post(':sessionId/pause')
  @ApiOperation({ summary: 'Pausar sesión Pomodoro activa' })
  @HttpCode(200)
  async pause(
    @CurrentUserId() userId: string,
    @Param('sessionId', ParseUUIDPipe) sessionId: string,
  ) {
    return {
      message: 'Pomodoro pausado',
      data: await this.pomodoro.pause(userId, sessionId),
    };
  }

  @Post(':sessionId/resume')
  @ApiOperation({ summary: 'Reanudar sesión Pomodoro pausada' })
  @HttpCode(200)
  async resume(
    @CurrentUserId() userId: string,
    @Param('sessionId', ParseUUIDPipe) sessionId: string,
  ) {
    return {
      message: 'Pomodoro reanudado',
      data: await this.pomodoro.resume(userId, sessionId),
    };
  }

  @Post(':sessionId/finish')
  @ApiOperation({ summary: 'Finalizar sesión Pomodoro activa' })
  @HttpCode(200)
  async finish(
    @CurrentUserId() userId: string,
    @Param('sessionId', ParseUUIDPipe) sessionId: string,
  ) {
    return {
      message: 'Sesión finalizada',
      data: await this.pomodoro.finishEarly(userId, sessionId),
    };
  }
}
