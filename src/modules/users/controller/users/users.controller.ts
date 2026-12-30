import { Body, Controller, Get, Patch, UseGuards } from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiCookieAuth,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';

import { JwtAuthGuard } from '@app/modules/auth/guards/jwt-auth/jwt-auth.guard';

import { CurrentUserId } from '@modules/auth/decorators/current-user-id.decorator';

import { UsersService } from '@modules/users/services/users/users.service';

import { UpdateUserDto } from '@modules/users/dto/user.dto';

@ApiTags('Usuarios')
@ApiBearerAuth('access-token')
@ApiCookieAuth('browser-cookie')
@UseGuards(JwtAuthGuard)
@Controller('users')
export class UsersController {
  constructor(private readonly users: UsersService) {}

  @Get('me')
  @ApiOperation({ summary: 'Obtener información del usuario autenticado' })
  async me(@CurrentUserId() userId: string) {
    return {
      message: 'Usuario encontrado',
      data: await this.users.findOne(userId),
    };
  }

  @Patch('me')
  @ApiOperation({ summary: 'Actualizar información del usuario autenticado' })
  async update(@CurrentUserId() userId: string, @Body() dto: UpdateUserDto) {
    return {
      message: 'Usuario actualizado',
      data: await this.users.update(userId, dto),
    };
  }
}
