import {
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  UseGuards,
} from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';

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
}
