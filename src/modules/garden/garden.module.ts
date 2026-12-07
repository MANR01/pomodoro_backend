import { AuthModule } from '@modules/auth/auth.module';
import { MyGardenController } from '@modules/garden/controller/my-garden.controller';
import { Module } from '@nestjs/common';
import { GardenController } from '@modules/garden/controller/garden.controller';
import { GardenService } from '@modules/garden/service/garden.service';
import { DevelopmentOnlyGuard } from '@modules/skills/guards/development-only.guard';

@Module({
  imports: [AuthModule],
  controllers: [GardenController, MyGardenController],
  providers: [GardenService, DevelopmentOnlyGuard],
})
export class GardenModule {}
