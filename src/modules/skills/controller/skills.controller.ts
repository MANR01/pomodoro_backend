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

import { ApiOperation, ApiParam, ApiQuery, ApiTags } from '@nestjs/swagger';

import { SkillsService } from '@modules/skills/service/skills.service';

import { CreateSkillDto, UpdateSkillDto } from '@modules/skills/dto/skill.dto';

import { DevelopmentOnlyGuard } from '@modules/skills/guards/development-only.guard';

/** DEV ONLY: Replace userId route parameter with req.user.id after JWT rollout. */
@ApiTags('Skills')
@ApiParam({
  name: 'userId',
  format: 'uuid',
  description: 'UUID de usuario de prueba',
})
@UseGuards(DevelopmentOnlyGuard)
@Controller('dev/skills/:userId')
export class SkillsController {
  constructor(private readonly skills: SkillsService) {}

  @Post()
  @ApiOperation({ summary: 'Crear skill' })
  @ApiParam({ name: 'userId', format: 'uuid' })
  async create(
    @Param('userId', new ParseUUIDPipe()) userId: string,
    @Body() dto: CreateSkillDto,
  ) {
    const skill = await this.skills.create(userId, dto);
    return {
      message: 'Skill creada',
      data: skill,
    };
  }

  @Get()
  @ApiOperation({ summary: 'Consultar skills del usuario' })
  @ApiQuery({ name: 'includeArchived', required: false, type: Boolean })
  async findAll(
    @Param('userId', new ParseUUIDPipe()) userId: string,
    @Query('includeArchived', new ParseBoolPipe({ optional: true }))
    includeArchived?: boolean,
  ) {
    const skill = await this.skills.findAll(userId, includeArchived);
    return {
      message: 'Skills encontradas',
      data: skill,
    };
  }

  @Get(':skillId')
  @ApiParam({ name: 'skillId', format: 'uuid' })
  @ApiOperation({ summary: 'Consultar skill por ID' })
  async findOne(
    @Param('userId', new ParseUUIDPipe()) userId: string,
    @Param('skillId', new ParseUUIDPipe()) skillId: string,
  ) {
    const skill = await this.skills.findOne(userId, skillId);
    return {
      message: 'Skill encontrada',
      data: skill,
    };
  }

  @Patch(':skillId')
  @ApiParam({ name: 'skillId', format: 'uuid' })
  @ApiOperation({ summary: 'Actualizar skill activa' })
  async update(
    @Param('userId', new ParseUUIDPipe()) userId: string,
    @Param('skillId', new ParseUUIDPipe()) skillId: string,
    @Body() dto: UpdateSkillDto,
  ) {
    const skill = await this.skills.update(userId, skillId, dto);
    return {
      message: 'Skill actualizada',
      data: skill,
    };
  }

  @Patch(':skillId/archive')
  @ApiParam({ name: 'skillId', format: 'uuid' })
  @ApiOperation({ summary: 'Archivar skill sin borrar historial' })
  async archive(
    @Param('userId', new ParseUUIDPipe()) userId: string,
    @Param('skillId', new ParseUUIDPipe()) skillId: string,
  ) {
    const skill = await this.skills.archive(userId, skillId);
    return {
      message: 'Skill archivada',
      data: skill,
    };
  }
}
