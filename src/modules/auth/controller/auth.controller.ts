import {
  Body,
  Controller,
  Get,
  Header,
  HttpCode,
  Post,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';

import { LoginDto } from '@modules/auth/dto/login.dto';
import { CreateUserDto } from '@modules/users/dto/user.dto';
import { RefreshTokenDto } from '@modules/auth/dto/refresh-token.dto';

import { AuthRateLimitGuard } from '@app/modules/auth/guards/auth-rate-limit/auth-rate-limit.guard';
import { JwtAuthGuard } from '@app/modules/auth/guards/jwt-auth/jwt-auth.guard';

import { CurrentUserId } from '@modules/auth/decorators/current-user-id.decorator';
import { CurrentSessionId } from '@modules/auth/decorators/current-session-id.decorator';

import { AuthService } from '@modules/auth/service/auth/auth.service';

@ApiTags('Autenticación')
@Controller('auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  @Post('register')
  @HttpCode(201)
  @Header('Cache-Control', 'no-store')
  @UseGuards(AuthRateLimitGuard)
  @ApiOperation({ summary: 'Registrar cuenta si el registro está habilitado' })
  async register(@Body() dto: CreateUserDto) {
    return {
      message: 'Usuario registrado',
      data: await this.authService.register(dto),
    };
  }

  @Post('login')
  @UseGuards(AuthRateLimitGuard)
  @HttpCode(200)
  @Header('Cache-Control', 'no-store')
  @ApiOperation({ summary: 'Iniciar sesión' })
  async login(@Body() dto: LoginDto) {
    return {
      message: 'Sesión iniciada',
      data: await this.authService.login(dto),
    };
  }

  @Post('refresh')
  @HttpCode(200)
  @Header('Cache-Control', 'no-store')
  @ApiOperation({ summary: 'Rotar refresh token y emitir nuevos tokens' })
  async refresh(@Body() dto: RefreshTokenDto) {
    return {
      message: 'Sesión renovada',
      data: await this.authService.refresh(dto.refreshToken),
    };
  }

  @Post('logout')
  @HttpCode(200)
  @ApiBearerAuth('access-token')
  @UseGuards(JwtAuthGuard)
  @ApiOperation({ summary: 'Revocar la sesión autenticada inmediatamente' })
  async logout(
    @CurrentUserId() userId: string,
    @CurrentSessionId() sessionId: string,
  ) {
    await this.authService.logout(userId, sessionId);
    return { message: 'Sesión cerrada' };
  }

  @Get('me')
  @ApiBearerAuth('access-token')
  @UseGuards(JwtAuthGuard)
  @ApiOperation({ summary: 'Consultar el usuario del token' })
  async me(@CurrentUserId() userId: string) {
    return {
      message: 'Usuario autenticado',
      data: await this.authService.me(userId),
    };
  }
}
