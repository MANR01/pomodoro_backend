import { Module } from '@nestjs/common';
import { GardenController } from '@modules/garden/controller/garden.controller';
import { GardenService } from '@modules/garden/service/garden.service';
import { DevelopmentOnlyGuard } from '@modules/skills/guards/development-only.guard';

@Module({
  controllers: [GardenController],
  providers: [GardenService, DevelopmentOnlyGuard],
})
export class GardenModule {}
