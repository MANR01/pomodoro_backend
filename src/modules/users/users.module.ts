import { AuthModule } from '@modules/auth/auth.module';

import { Module } from '@nestjs/common';

import { UsersController } from '@app/modules/users/controller/users/users.controller';
import { AdminUsersController } from '@app/modules/users/controller/admin-user/admin-users.controller';
import { AdminGuard } from '@modules/users/guards/admin.guard';

import { UsersService } from '@modules/users/services/users/users.service';
import { BootstrapUserService } from '@modules/users/services/bootstrap/bootstrap-user.service';

import { UserOnboardingController } from '@modules/users/controller/onboarding/user-onboarding.controller';
import { UserOnboardingService } from '@modules/users/services/onboarding/user-onboarding.service';

@Module({
  imports: [AuthModule],
  controllers: [
    UsersController,
    AdminUsersController,
    UserOnboardingController,
  ],
  providers: [
    UsersService,
    BootstrapUserService,
    AdminGuard,
    UserOnboardingService,
  ],
  exports: [UsersService],
})
export class UsersModule {}
