import { AuthModule } from '@modules/auth/auth.module';
import { MyGardenController } from '@modules/garden/controller/my-garden.controller';
import { Module } from '@nestjs/common';
import { GardenService } from '@modules/garden/service/garden.service';

@Module({
  imports: [AuthModule],
  controllers: [MyGardenController],
  providers: [GardenService],
})
export class GardenModule {}
