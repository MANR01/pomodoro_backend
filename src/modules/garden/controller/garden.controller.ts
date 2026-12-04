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
import { ApiOperation, ApiParam, ApiTags } from '@nestjs/swagger';

import { CreatePlantDto } from '@modules/garden/dto/create-plant.dto';
import { GardenService } from '@modules/garden/service/garden.service';
import { DevelopmentOnlyGuard } from '@modules/skills/guards/development-only.guard';

@ApiTags('Garden')
@UseGuards(DevelopmentOnlyGuard)
@Controller('dev/garden')
export class GardenController {
  constructor(private readonly garden: GardenService) {}

  @Get('species')
  @ApiOperation({ summary: 'Catálogo de especies seleccionables' })
  async species() {
    return {
      message: 'Especies disponibles',
      data: await this.garden.species(),
    };
  }

  @Post(':userId/plants')
  @ApiParam({ name: 'userId', format: 'uuid' })
  @ApiOperation({ summary: 'Crear una planta permanente asociada a una skill' })
  async create(
    @Param('userId', ParseUUIDPipe) userId: string,
    @Body() dto: CreatePlantDto,
  ) {
    return {
      message: 'Planta registrada',
      data: await this.garden.create(userId, dto),
    };
  }

  @Get(':userId/plants')
  @ApiParam({ name: 'userId', format: 'uuid' })
  @ApiOperation({ summary: 'Consultar jardín completo' })
  async all(@Param('userId', ParseUUIDPipe) userId: string) {
    return {
      message: 'Jardín consultado',
      data: await this.garden.all(userId),
    };
  }

  @Get(':userId/active')
  @ApiParam({ name: 'userId', format: 'uuid' })
  @ApiOperation({ summary: 'Consultar planta seleccionada' })
  async active(@Param('userId', ParseUUIDPipe) userId: string) {
    const data = await this.garden.active(userId);
    return {
      message: data
        ? 'Planta activa encontrada'
        : 'No hay una planta seleccionada',
      data,
    };
  }

  @Patch(':userId/plants/:plantId/activate')
  @ApiParam({ name: 'userId', format: 'uuid' })
  @ApiParam({ name: 'plantId', format: 'uuid' })
  @ApiOperation({ summary: 'Seleccionar planta de otra skill' })
  async activate(
    @Param('userId', ParseUUIDPipe) userId: string,
    @Param('plantId', ParseUUIDPipe) plantId: string,
  ) {
    return {
      message: 'Planta seleccionada',
      data: await this.garden.activate(userId, plantId),
    };
  }
}
