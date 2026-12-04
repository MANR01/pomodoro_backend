import { Module } from '@nestjs/common';
import { GardenController } from '@modules/garden/controller/garden.controller';
import { GardenService } from '@modules/garden/service/garden.service';

@Module({
  controllers: [GardenController],
  providers: [GardenService],
})
export class GardenModule {}
