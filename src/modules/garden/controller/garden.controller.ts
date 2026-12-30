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

import { CreatePlantDto } from '@modules/garden/dto/create-plant.dto';

import { GardenService } from '@modules/garden/service/garden.service';

@ApiTags('Garden')
@ApiBearerAuth('access-token')
@ApiCookieAuth('browser-cookie')
@UseGuards(JwtAuthGuard)
@Controller('garden')
export class GardenController {
  constructor(private readonly garden: GardenService) {}

  @Get('species')
  @ApiOperation({ summary: 'Listar especies disponibles' })
  async species() {
    return {
      message: 'Especies disponibles',
      data: await this.garden.species(),
    };
  }

  @Post('plants')
  @ApiOperation({ summary: 'Registrar planta en el jardín' })
  async create(@CurrentUserId() userId: string, @Body() dto: CreatePlantDto) {
    return {
      message: 'Planta registrada',
      data: await this.garden.create(userId, dto),
    };
  }

  @Get('plants')
  @ApiOperation({ summary: 'Listar todas las plantas en el jardín' })
  async all(@CurrentUserId() userId: string) {
    return {
      message: 'Jardín consultado',
      data: await this.garden.all(userId),
    };
  }

  @Get('active')
  @ApiOperation({ summary: 'Obtener la planta activa en el jardín' })
  async active(@CurrentUserId() userId: string) {
    const data = await this.garden.active(userId);
    return {
      message: data
        ? 'Planta activa encontrada'
        : 'No hay una planta seleccionada',
      data,
    };
  }

  @Patch('plants/:plantId/activate')
  @ApiOperation({ summary: 'Seleccionar planta activa en el jardín' })
  async activate(
    @CurrentUserId() userId: string,
    @Param('plantId', ParseUUIDPipe) plantId: string,
  ) {
    return {
      message: 'Planta seleccionada',
      data: await this.garden.activate(userId, plantId),
    };
  }
}
