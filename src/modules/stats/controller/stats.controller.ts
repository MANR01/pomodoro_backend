import {
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Query,
  UseGuards,
} from '@nestjs/common';
import { ApiOperation, ApiQuery, ApiTags } from '@nestjs/swagger';

import { DevelopmentOnlyGuard } from '@modules/skills/guards/development-only.guard';

import { StatsService } from '@modules/stats/service/stats.service';

@ApiTags('Estadísticas')
@UseGuards(DevelopmentOnlyGuard)
@Controller('dev/stats/:userId')
export class StatsController {
  constructor(private readonly statsService: StatsService) {}

  @Get('summary')
  @ApiOperation({
    summary: 'Consultar estadísticas generales del usuario',
  })
  async summary(@Param('userId', ParseUUIDPipe) userId: string) {
    const data = await this.statsService.getSummary(userId);

    return {
      message: 'Estadísticas generales consultadas',
      data,
    };
  }

  @Get('skills')
  @ApiOperation({
    summary: 'Consultar estadísticas agrupadas por skill',
  })
  async skills(@Param('userId', ParseUUIDPipe) userId: string) {
    const data = await this.statsService.getSkills(userId);

    return {
      message: 'Estadísticas por skill consultadas',
      data,
    };
  }

  @Get('skills/:skillId')
  @ApiOperation({
    summary: 'Consultar estadísticas detalladas de una skill',
  })
  async skillDetail(
    @Param('userId', ParseUUIDPipe) userId: string,
    @Param('skillId', ParseUUIDPipe) skillId: string,
  ) {
    const data = await this.statsService.getSkillDetail(userId, skillId);

    return {
      message: 'Detalle de estadísticas de la skill consultado',
      data,
    };
  }

  @Get('daily')
  @ApiOperation({
    summary: 'Consultar actividad diaria del usuario',
  })
  @ApiQuery({
    name: 'from',
    required: false,
    example: '2026-12-01',
    description: 'Fecha inicial YYYY-MM-DD',
  })
  @ApiQuery({
    name: 'to',
    required: false,
    example: '2026-12-07',
    description: 'Fecha final YYYY-MM-DD',
  })
  async daily(
    @Param('userId', ParseUUIDPipe) userId: string,
    @Query('from') from?: string,
    @Query('to') to?: string,
  ) {
    const data = await this.statsService.getDaily(userId, from, to);

    return {
      message: 'Actividad diaria consultada',
      data,
    };
  }
}
