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
import { RefreshTokenDto } from '@modules/auth/dto/refresh-token.dto';
import { CurrentUserId } from '@modules/auth/decorators/current-user-id.decorator';
import { CurrentSessionId } from '@modules/auth/decorators/current-session-id.decorator';
import { JwtAuthGuard } from '@modules/auth/guards/jwt-auth.guard';
import { AuthService } from '@modules/auth/service/auth.service';

@ApiTags('Autenticación')
@Controller('auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  @Post('login')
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
