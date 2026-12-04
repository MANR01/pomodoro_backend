import { Module } from '@nestjs/common';

import { StatsController } from '@modules/stats/controller/stats.controller';

import { StatsService } from '@modules/stats/service/stats.service';

@Module({
  controllers: [StatsController],
  providers: [StatsService],
})
export class StatsModule {}
