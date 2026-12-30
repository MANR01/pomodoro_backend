import {
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Query,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiCookieAuth,
  ApiOperation,
  ApiQuery,
  ApiTags,
} from '@nestjs/swagger';

import { JwtAuthGuard } from '@app/modules/auth/guards/jwt-auth/jwt-auth.guard';

import { CurrentUserId } from '@modules/auth/decorators/current-user-id.decorator';

import { StatsService } from '@modules/stats/service/stats.service';

@ApiTags('Estadísticas')
@ApiBearerAuth('access-token')
@ApiCookieAuth('browser-cookie')
@UseGuards(JwtAuthGuard)
@Controller('stats')
export class StatsController {
  constructor(private readonly stats: StatsService) {}

  @Get('summary')
  @ApiOperation({ summary: 'Obtener resumen de estadísticas generales' })
  async summary(@CurrentUserId() userId: string) {
    return {
      message: 'Estadísticas generales consultadas',
      data: await this.stats.getSummary(userId),
    };
  }

  @Get('skills')
  @ApiOperation({ summary: 'Obtener estadísticas por skill' })
  async skills(@CurrentUserId() userId: string) {
    return {
      message: 'Estadísticas por skill consultadas',
      data: await this.stats.getSkills(userId),
    };
  }

  @Get('skills/:skillId')
  @ApiOperation({ summary: 'Obtener detalle de estadísticas de una skill' })
  async skillDetail(
    @CurrentUserId() userId: string,
    @Param('skillId', ParseUUIDPipe) skillId: string,
  ) {
    return {
      message: 'Detalle de estadísticas de la skill consultado',
      data: await this.stats.getSkillDetail(userId, skillId),
    };
  }

  @Get('daily')
  @ApiOperation({ summary: 'Obtener actividad diaria' })
  @ApiQuery({ name: 'from', required: false, example: '2026-12-01' })
  @ApiQuery({ name: 'to', required: false, example: '2026-12-07' })
  async daily(
    @CurrentUserId() userId: string,
    @Query('from') from?: string,
    @Query('to') to?: string,
  ) {
    return {
      message: 'Actividad diaria consultada',
      data: await this.stats.getDaily(userId, from, to),
    };
  }
}
