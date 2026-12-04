import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  UseGuards,
} from '@nestjs/common';

import { ApiOperation, ApiParam, ApiTags } from '@nestjs/swagger';

import { UsersService } from '@modules/users/services/users/users.service';

import { CreateUserDto, UpdateUserDto } from '@modules/users/dto/user.dto';

import { DevelopmentOnlyGuard } from '@modules/skills/guards/development-only.guard';

/** Rutas exclusivamente locales; sustituir por JWT y permisos antes de publicar. */
@ApiTags('Usuarios')
@UseGuards(DevelopmentOnlyGuard)
@Controller('dev/users')
export class UsersController {
  constructor(private readonly users: UsersService) {}

  @Post()
  @ApiOperation({ summary: 'Crear usuario de desarrollo' })
  async create(@Body() dto: CreateUserDto) {
    const user = await this.users.create(dto);
    return {
      message: 'Usuario creado',
      data: user,
    };
  }

  @Get()
  @ApiOperation({ summary: 'Listar usuarios de desarrollo' })
  async findAll() {
    const users = await this.users.findAll();
    return {
      message: 'Usuarios encontrados',
      data: users,
    };
  }

  @Get(':id')
  @ApiOperation({ summary: 'Consultar usuario por ID' })
  @ApiParam({ name: 'id', format: 'uuid' })
  async findOne(@Param('id', ParseUUIDPipe) id: string) {
    const user = await this.users.findOne(id);
    return {
      message: 'Usuario encontrado',
      data: user,
    };
  }

  @Patch(':id')
  @ApiOperation({ summary: 'Actualizar usuario por ID' })
  @ApiParam({ name: 'id', format: 'uuid' })
  async update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateUserDto,
  ) {
    const user = await this.users.update(id, dto);
    return {
      message: 'Usuario actualizado',
      data: user,
    };
  }

  @Delete(':id')
  @ApiOperation({ summary: 'Eliminar usuario por ID' })
  @ApiParam({ name: 'id', format: 'uuid' })
  async delete(@Param('id', ParseUUIDPipe) id: string) {
    const user = await this.users.delete(id);
    return {
      message: 'Usuario eliminado',
      data: user,
    };
  }
}
