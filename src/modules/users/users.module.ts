import { AuthModule } from '@modules/auth/auth.module';
import { MyUsersController } from '@modules/users/controller/my-users.controller';
import { Module } from '@nestjs/common';

import { UsersService } from '@modules/users/services/users/users.service';
import { BootstrapUserService } from '@modules/users/services/bootstrap/bootstrap-user.service';

@Module({
  imports: [AuthModule],
  controllers: [MyUsersController],
  providers: [UsersService, BootstrapUserService],
  exports: [UsersService],
})
export class UsersModule {}
