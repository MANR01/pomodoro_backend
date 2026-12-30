import {
  Body,
  Controller,
  Optional,
  Req,
  Res,
  Get,
  Header,
  HttpCode,
  Post,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiCookieAuth,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import { ConfigService } from '@nestjs/config';
import type { Request, Response } from 'express';
import {
  readCookie,
  REFRESH_COOKIE,
  setBrowserCookies,
  clearBrowserCookies,
} from '@modules/auth/utils/cookies/browser-cookies';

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
  constructor(
    private readonly authService: AuthService,
    @Optional() private readonly config?: ConfigService,
  ) {}

  private get browserCookies(): boolean {
    return this.config?.get<string>('AUTH_COOKIE_ENABLED') === 'true';
  }

  private get cookieSecure(): boolean {
    return this.config?.get<string>('NODE_ENV') === 'production';
  }

  private get csrfSecret(): string {
    return this.config?.get<string>('JWT_ACCESS_SECRET') ?? '';
  }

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
  async login(
    @Body() dto: LoginDto,
    @Res({ passthrough: true }) response?: Response,
  ) {
    const tokens = await this.authService.login(dto);
    if (this.browserCookies && response) {
      setBrowserCookies(response, tokens, this.cookieSecure, this.csrfSecret);
      return { message: 'Sesión iniciada', data: { authenticated: true } };
    }
    return { message: 'Sesión iniciada', data: tokens };
  }

  @Post('refresh')
  @HttpCode(200)
  @Header('Cache-Control', 'no-store')
  @ApiOperation({ summary: 'Rotar refresh token y emitir nuevos tokens' })
  async refresh(
    @Body() dto: RefreshTokenDto | undefined,
    @Req() request?: Request,
    @Res({ passthrough: true }) response?: Response,
  ) {
    const refreshToken =
      this.browserCookies && request
        ? readCookie(request, REFRESH_COOKIE)
        : dto?.refreshToken;
    const tokens = await this.authService.refresh(refreshToken ?? '');
    if (this.browserCookies && response) {
      setBrowserCookies(response, tokens, this.cookieSecure, this.csrfSecret);
      return { message: 'Sesión renovada', data: { authenticated: true } };
    }
    return { message: 'Sesión renovada', data: tokens };
  }

  @Post('logout')
  @HttpCode(200)
  @ApiBearerAuth('access-token')
  @ApiCookieAuth('browser-cookie')
  @UseGuards(JwtAuthGuard)
  @ApiOperation({ summary: 'Revocar la sesión autenticada inmediatamente' })
  async logout(
    @CurrentUserId() userId: string,
    @CurrentSessionId() sessionId: string,
    @Res({ passthrough: true }) response?: Response,
  ) {
    await this.authService.logout(userId, sessionId);
    if (this.browserCookies && response)
      clearBrowserCookies(response, this.cookieSecure);
    return { message: 'Sesión cerrada' };
  }

  @Get('me')
  @ApiBearerAuth('access-token')
  @ApiCookieAuth('browser-cookie')
  @UseGuards(JwtAuthGuard)
  @ApiOperation({ summary: 'Consultar el usuario del token' })
  async me(@CurrentUserId() userId: string) {
    return {
      message: 'Usuario autenticado',
      data: await this.authService.me(userId),
    };
  }
}
