import { Module } from '@nestjs/common';

import { UsersController } from './controller/users.controller';

import { UsersService } from './services/users/users.service';
import { BootstrapUserService } from './services/bootstrap/bootstrap-user.service';

import { DevelopmentOnlyGuard } from '../skills/guards/development-only.guard';

@Module({
  controllers: [UsersController],
  providers: [UsersService, BootstrapUserService, DevelopmentOnlyGuard],
  exports: [UsersService],
})
export class UsersModule {}
