import { AuthModule } from '@modules/auth/auth.module';

import { Module } from '@nestjs/common';

import { UsersController } from '@app/modules/users/controller/users.controller';

import { UsersService } from '@modules/users/services/users/users.service';
import { BootstrapUserService } from '@modules/users/services/bootstrap/bootstrap-user.service';

@Module({
  imports: [AuthModule],
  controllers: [UsersController],
  providers: [UsersService, BootstrapUserService],
  exports: [UsersService],
})
export class UsersModule {}
