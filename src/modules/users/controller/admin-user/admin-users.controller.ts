import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiCookieAuth,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';

import { JwtAuthGuard } from '@app/modules/auth/guards/jwt-auth/jwt-auth.guard';

import { CurrentUserId } from '@modules/auth/decorators/current-user-id.decorator';

import { AdminGuard } from '@modules/users/guards/admin.guard';

import { UsersService } from '@modules/users/services/users/users.service';

import { CreateUserDto, SetUserStatusDto } from '@modules/users/dto/user.dto';

@ApiTags('Administración de usuarios')
@ApiBearerAuth('access-token')
@ApiCookieAuth('browser-cookie')
@UseGuards(JwtAuthGuard, AdminGuard)
@Controller('admin/users')
export class AdminUsersController {
  constructor(private readonly users: UsersService) {}

  @Get()
  @ApiOperation({ summary: 'Listar usuarios (solo administrador)' })
  async list() {
    return {
      message: 'Usuarios encontrados',
      data: await this.users.findAll(),
    };
  }

  @Post()
  @ApiOperation({ summary: 'Crear usuario (solo administrador)' })
  async create(@Body() dto: CreateUserDto) {
    return { message: 'Usuario creado', data: await this.users.create(dto) };
  }

  @Patch(':id/status')
  @ApiOperation({
    summary: 'Activar o desactivar usuario (solo administrador)',
  })
  @ApiOperation({
    summary: 'Activar o desactivar usuario (solo administrador)',
  })
  async status(
    @CurrentUserId() adminId: string,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: SetUserStatusDto,
  ) {
    return {
      message: 'Estado actualizado',
      data: await this.users.setActive(adminId, id, dto.isActive),
    };
  }
}
