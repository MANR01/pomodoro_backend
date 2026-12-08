import { AuthModule } from '@modules/auth/auth.module';
import { MyStatsController } from '@modules/stats/controller/my-stats.controller';
import { Module } from '@nestjs/common';

import { StatsService } from '@modules/stats/service/stats.service';

@Module({
  imports: [AuthModule],
  controllers: [MyStatsController],
  providers: [StatsService],
})
export class StatsModule {}
