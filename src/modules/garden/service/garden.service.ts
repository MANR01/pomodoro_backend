import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { DataSource, EntityManager } from 'typeorm';

import { Plant } from '@database/entities/plant.entity';
import { PlantSpecies } from '@database/entities/plant-species.entity';
import { Skill } from '@database/entities/skill.entity';
import { User } from '@database/entities/user.entity';
import { FocusSession } from '@database/entities/focus-session.entity';

import { PlantStatus } from '@database/enum/plant.status';
import { SessionStatus } from '@database/enum/sesion-status';

import { CreatePlantDto } from '@modules/garden/dto/create-plant.dto';

@Injectable()
export class GardenService {
  constructor(private readonly dataSource: DataSource) {}

  private async lockUser(
    manager: EntityManager,
    userId: string,
  ): Promise<void> {
    const user = await manager.getRepository(User).findOne({
      where: { id: userId },
      lock: { mode: 'pessimistic_write' },
    });
    if (!user) throw new NotFoundException('Usuario no encontrado');
    if (!user.isActive) throw new ConflictException('Usuario inactivo');
  }

  private toView(plant: Plant) {
    const targetMinutes = plant.plantSpecies.targetMinutes;
    const progressPercent = Math.min(
      100,
      Math.floor((plant.growthMinutes / targetMinutes) * 100),
    );
    const stage =
      progressPercent >= 100
        ? 'mature'
        : progressPercent >= 50
          ? 'young'
          : progressPercent >= 25
            ? 'sprout'
            : 'seed';
    return {
      id: plant.id,
      skill: { id: plant.skill.id, name: plant.skill.name },
      species: {
        code: plant.plantSpecies.code,
        name: plant.plantSpecies.name,
        description: plant.plantSpecies.description,
        targetMinutes,
      },
      status: plant.status,
      isSelected: plant.isSelected,
      growth: {
        minutes: Math.min(plant.growthMinutes, targetMinutes),
        stage,
        progressPercent,
        remainingMinutes: Math.max(0, targetMinutes - plant.growthMinutes),
      },
      createdAt: plant.createdAt,
    };
  }

  async species() {
    return this.dataSource.getRepository(PlantSpecies).find({
      where: { isActive: true },
      order: { sortOrder: 'ASC' },
    });
  }

  async create(userId: string, dto: CreatePlantDto) {
    return this.dataSource.transaction(async (manager) => {
      await this.lockUser(manager, userId);
      const skills = manager.getRepository(Skill);
      const skill = await skills.findOneBy({ id: dto.skillId, userId });
      if (!skill || skill.archivedAt) {
        throw new NotFoundException('Skill no encontrada o archivada');
      }
      const species = await manager.getRepository(PlantSpecies).findOneBy({
        code: dto.speciesCode,
        isActive: true,
      });
      if (!species) throw new NotFoundException('Especie no disponible');

      const plants = manager.getRepository(Plant);
      const existing = await plants.find({ where: { userId } });
      if (existing.some((p) => p.skillId === dto.skillId)) {
        throw new ConflictException('La skill ya tiene una planta permanente');
      }
      if (existing.some((p) => p.species === dto.speciesCode)) {
        throw new ConflictException('Esta especie ya existe en el jardín');
      }
      if (existing.length >= 10) {
        throw new ConflictException(
          'El jardín admite como máximo diez plantas',
        );
      }
      const hasSelected = existing.some((p) => p.isSelected);
      const plant = await plants.save(
        plants.create({
          userId,
          skillId: skill.id,
          species: species.code,
          status: hasSelected ? PlantStatus.DORMANT : PlantStatus.ACTIVE,
          isSelected: !hasSelected,
          growthMinutes: 0,
        }),
      );
      return this.toView(
        Object.assign(plant, { skill, plantSpecies: species }),
      );
    });
  }

  async all(userId: string) {
    const plants = await this.dataSource.getRepository(Plant).find({
      where: { userId },
      relations: { skill: true, plantSpecies: true },
      order: { createdAt: 'ASC' },
    });
    return plants.map((plant) => this.toView(plant));
  }

  async active(userId: string) {
    const plant = await this.dataSource.getRepository(Plant).findOne({
      where: { userId, isSelected: true },
      relations: { skill: true, plantSpecies: true },
    });
    return plant ? this.toView(plant) : null;
  }

  async activate(userId: string, plantId: string) {
    return this.dataSource.transaction(async (manager) => {
      await this.lockUser(manager, userId);
      const repo = manager.getRepository(Plant);
      const target = await repo.findOne({
        where: { id: plantId, userId },
        relations: { skill: true, plantSpecies: true },
      });
      if (!target) throw new NotFoundException('Planta no encontrada');
      if (target.skill.archivedAt) {
        throw new ConflictException('La skill está archivada');
      }
      const ongoing = await manager.getRepository(FocusSession).findOne({
        where: [
          { userId, status: SessionStatus.RUNNING },
          { userId, status: SessionStatus.PAUSED },
        ],
      });
      if (ongoing) {
        throw new ConflictException(
          'Finaliza o cancela el Pomodoro antes de cambiar de planta',
        );
      }
      if (target.isSelected) return this.toView(target);
      const current = await repo.findOneBy({
        userId,
        status: PlantStatus.ACTIVE,
      });
      // A single transaction + user lock keeps the unique active index valid.
      if (current) {
        current.isSelected = false;
        if (current.status === PlantStatus.ACTIVE) {
          current.status = PlantStatus.DORMANT;
        }
        await repo.save(current);
      }
      target.isSelected = true;
      if (target.status === PlantStatus.DORMANT) {
        target.status = PlantStatus.ACTIVE;
      }
      await repo.save(target);
      return this.toView(target);
    });
  }
}
