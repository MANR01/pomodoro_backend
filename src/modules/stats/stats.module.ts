import { AuthModule } from '@modules/auth/auth.module';

import { StatsController } from '@modules/stats/controller/stats.controller';

import { Module } from '@nestjs/common';

import { StatsService } from '@modules/stats/service/stats.service';

@Module({
  imports: [AuthModule],
  controllers: [StatsController],
  providers: [StatsService],
})
export class StatsModule {}
