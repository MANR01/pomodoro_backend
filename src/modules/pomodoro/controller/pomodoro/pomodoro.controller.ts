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

import { DevelopmentOnlyGuard } from '../../../skills/guards/development-only.guard';

import { StartPomodoroDto } from '../../dto/pomodoro.dto';

import { PomodoroService } from '../../service/pomodoro/pomodoro.service';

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
  @ApiOperation({ summary: 'Consultar Pomodoro activo' })
  async active(@Param('userId', ParseUUIDPipe) userId: string) {
    const data = await this.pomodoroService.getActive(userId);
    return { message: 'Consulta realizada', data };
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
