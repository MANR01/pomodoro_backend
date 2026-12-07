import {
  Body,
  Controller,
  Get,
  HttpCode,
  Post,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';

import { LoginDto } from '@modules/auth/dto/login.dto';

import { CurrentUserId } from '@modules/auth/decorators/current-user-id.decorator';

import { JwtAuthGuard } from '@modules/auth/guards/jwt-auth.guard';

import { AuthService } from '@modules/auth/service/auth.service';

@ApiTags('Autenticación')
@Controller('auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  @Post('login')
  @HttpCode(200)
  @ApiOperation({ summary: 'Iniciar sesión' })
  async login(@Body() dto: LoginDto) {
    return {
      message: 'Sesión iniciada',
      data: await this.authService.login(dto),
    };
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
