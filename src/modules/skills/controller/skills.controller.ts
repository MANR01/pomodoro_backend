import {
  Body,
  Controller,
  Get,
  Param,
  ParseBoolPipe,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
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

import { SkillsService } from '@modules/skills/service/skills.service';

import { CreateSkillDto, UpdateSkillDto } from '@modules/skills/dto/skill.dto';

@ApiTags('Skills')
@ApiBearerAuth('access-token')
@ApiCookieAuth('browser-cookie')
@UseGuards(JwtAuthGuard)
@Controller('skills')
export class SkillsController {
  constructor(private readonly skills: SkillsService) {}

  @Post()
  @ApiOperation({ summary: 'Crear skill propia' })
  async create(@CurrentUserId() userId: string, @Body() dto: CreateSkillDto) {
    return {
      message: 'Skill creada',
      data: await this.skills.create(userId, dto),
    };
  }

  @Get()
  @ApiOperation({ summary: 'Listar skills propias' })
  async findAll(
    @CurrentUserId() userId: string,
    @Query('includeArchived', new ParseBoolPipe({ optional: true }))
    includeArchived?: boolean,
  ) {
    return {
      message: 'Skills encontradas',
      data: await this.skills.findAll(userId, includeArchived),
    };
  }

  @Get(':skillId')
  @ApiOperation({ summary: 'Obtener skill propia por id' })
  async findOne(
    @CurrentUserId() userId: string,
    @Param('skillId', ParseUUIDPipe) skillId: string,
  ) {
    return {
      message: 'Skill encontrada',
      data: await this.skills.findOne(userId, skillId),
    };
  }

  @Patch(':skillId')
  @ApiOperation({ summary: 'Actualizar skill propia por id' })
  async update(
    @CurrentUserId() userId: string,
    @Param('skillId', ParseUUIDPipe) skillId: string,
    @Body() dto: UpdateSkillDto,
  ) {
    return {
      message: 'Skill actualizada',
      data: await this.skills.update(userId, skillId, dto),
    };
  }

  @Patch(':skillId/archive')
  @ApiOperation({ summary: 'Archivar skill propia por id' })
  async archive(
    @CurrentUserId() userId: string,
    @Param('skillId', ParseUUIDPipe) skillId: string,
  ) {
    return {
      message: 'Skill archivada',
      data: await this.skills.archive(userId, skillId),
    };
  }
}
