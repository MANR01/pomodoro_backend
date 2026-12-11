import { Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { ConfigModule, ConfigService } from '@nestjs/config';

import { AuthController } from '@app/modules/auth/controller/auth/auth.controller';

import { AuthService } from '@modules/auth/service/auth/auth.service';
import { AuthCleanupService } from '@app/modules/auth/service/auth-cleanup/auth-cleanup.service';
import { AuthRateLimitGuard } from '@app/modules/auth/guards/auth-rate-limit/auth-rate-limit.guard';

import { JwtAuthGuard } from '@app/modules/auth/guards/jwt-auth/jwt-auth.guard';

@Module({
  imports: [
    JwtModule.registerAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: (config: ConfigService) => {
        const secret = config.get<string>('JWT_ACCESS_SECRET');
        if (!secret || Buffer.byteLength(secret, 'utf8') < 32) {
          throw new Error('JWT_ACCESS_SECRET debe tener al menos 32 bytes');
        }
        return { secret, signOptions: { algorithm: 'HS256' as const } };
      },
    }),
  ],
  controllers: [AuthController],
  providers: [
    AuthService,
    JwtAuthGuard,
    AuthRateLimitGuard,
    AuthCleanupService,
  ],
  exports: [JwtAuthGuard, JwtModule],
})
export class AuthModule {}
