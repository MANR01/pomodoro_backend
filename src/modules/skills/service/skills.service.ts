import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';

import { DataSource, EntityManager } from 'typeorm';

import { Skill } from '../../../database/entities/skill.entity';
import { User } from '../../../database/entities/user.entity';

import { CreateSkillDto, UpdateSkillDto } from '../dto/skill.dto';

@Injectable()
export class SkillsService {
  constructor(private readonly dataSource: DataSource) {}

  private normalizeName(name: string): string {
    const normalized = name.trim().replace(/\s+/g, ' ');
    if (!normalized)
      throw new BadRequestException('El nombre no puede estar vacío');
    return normalized;
  }

  private async lockUser(
    manager: EntityManager,
    userId: string,
  ): Promise<void> {
    const user = await manager.getRepository(User).findOne({
      where: { id: userId },
      lock: { mode: 'pessimistic_write' },
    });
    if (!user) throw new NotFoundException('Usuario no encontrado');
  }

  private async checkUnique(
    manager: EntityManager,
    userId: string,
    name: string,
    excludeId?: string,
  ): Promise<void> {
    const query = manager
      .getRepository(Skill)
      .createQueryBuilder('skill')
      .where('skill.user_id = :userId', { userId })
      .andWhere('skill.archived_at IS NULL')
      .andWhere('LOWER(skill.name) = LOWER(:name)', { name });
    if (excludeId) query.andWhere('skill.id <> :excludeId', { excludeId });
    if (await query.getExists())
      throw new ConflictException('Ya existe una skill activa con ese nombre');
  }

  async create(userId: string, dto: CreateSkillDto): Promise<Skill> {
    const name = this.normalizeName(dto.name);
    return this.dataSource.transaction(async (manager) => {
      await this.lockUser(manager, userId);
      const repo = manager.getRepository(Skill);
      const activeCount = await repo
        .createQueryBuilder('skill')
        .where('skill.user_id = :userId', { userId })
        .andWhere('skill.archived_at IS NULL')
        .getCount();
      if (activeCount >= 10)
        throw new ConflictException('Máximo 10 skills activas');
      await this.checkUnique(manager, userId, name);
      return repo.save(
        repo.create({
          userId,
          name,
          description: dto.description?.trim() || null,
          archivedAt: null,
        }),
      );
    });
  }

  async findAll(userId: string, includeArchived = false): Promise<Skill[]> {
    const repo = this.dataSource.getRepository(Skill);
    const query = repo
      .createQueryBuilder('skill')
      .where('skill.user_id = :userId', { userId });
    if (!includeArchived) query.andWhere('skill.archived_at IS NULL');
    return query.orderBy('skill.created_at', 'DESC').getMany();
  }

  async findOne(userId: string, skillId: string): Promise<Skill> {
    const skill = await this.dataSource
      .getRepository(Skill)
      .findOneBy({ id: skillId, userId });
    if (!skill) throw new NotFoundException('Skill no encontrada');
    return skill;
  }

  async update(
    userId: string,
    skillId: string,
    dto: UpdateSkillDto,
  ): Promise<Skill> {
    return this.dataSource.transaction(async (manager) => {
      await this.lockUser(manager, userId);
      const repo = manager.getRepository(Skill);
      const skill = await repo.findOneBy({ id: skillId, userId });
      if (!skill) throw new NotFoundException('Skill no encontrada');
      if (skill.archivedAt)
        throw new ConflictException('No se puede editar una skill archivada');
      if (dto.name !== undefined) {
        const name = this.normalizeName(dto.name);
        await this.checkUnique(manager, userId, name, skillId);
        skill.name = name;
      }
      if (dto.description !== undefined)
        skill.description = dto.description?.trim() || null;
      return repo.save(skill);
    });
  }

  async archive(userId: string, skillId: string): Promise<Skill> {
    return this.dataSource.transaction(async (manager) => {
      await this.lockUser(manager, userId);
      const repo = manager.getRepository(Skill);
      const skill = await repo.findOneBy({ id: skillId, userId });
      if (!skill) throw new NotFoundException('Skill no encontrada');
      if (skill.archivedAt) return skill;
      skill.archivedAt = new Date();
      return repo.save(skill);
    });
  }
}
