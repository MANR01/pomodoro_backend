import { AuthModule } from '@modules/auth/auth.module';

import { GardenController } from '@modules/garden/controller/garden.controller';

import { Module } from '@nestjs/common';

import { GardenService } from '@modules/garden/service/garden.service';

@Module({
  imports: [AuthModule],
  controllers: [GardenController],
  providers: [GardenService],
})
export class GardenModule {}
