import { AuthModule } from '@modules/auth/auth.module';
import { MyUsersController } from '@modules/users/controller/my-users.controller';
import { Module } from '@nestjs/common';

import { UsersController } from '@modules/users/controller/users.controller';

import { UsersService } from '@modules/users/services/users/users.service';
import { BootstrapUserService } from '@modules/users/services/bootstrap/bootstrap-user.service';

import { DevelopmentOnlyGuard } from '@modules/skills/guards/development-only.guard';

@Module({
  imports: [AuthModule],
  controllers: [UsersController, MyUsersController],
  providers: [UsersService, BootstrapUserService, DevelopmentOnlyGuard],
  exports: [UsersService],
})
export class UsersModule {}
