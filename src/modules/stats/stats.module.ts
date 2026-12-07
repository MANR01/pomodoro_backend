import { AuthModule } from '@modules/auth/auth.module';
import { MyStatsController } from '@modules/stats/controller/my-stats.controller';
import { Module } from '@nestjs/common';

import { StatsController } from '@modules/stats/controller/stats.controller';

import { StatsService } from '@modules/stats/service/stats.service';

@Module({
  imports: [AuthModule],
  controllers: [StatsController, MyStatsController],
  providers: [StatsService],
})
export class StatsModule {}
