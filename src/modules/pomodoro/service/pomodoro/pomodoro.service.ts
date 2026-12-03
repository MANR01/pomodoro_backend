import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';

import { DataSource, EntityManager } from 'typeorm';

import { FocusSession } from '../../../../database/entities/focus-session.entity';
import { Skill } from '../../../../database/entities/skill.entity';
import { User } from '../../../../database/entities/user.entity';
import { Plant } from '../../../../database/entities/plant.entity';

import { PlantStatus } from '../../../../database/enum/plant.status';
import { SessionStatus } from '../../../../database/enum/sesion-status';

import { StartPomodoroDto } from '../../dto/pomodoro.dto';

@Injectable()
export class PomodoroService {
  constructor(private readonly dataSource: DataSource) {}

  private async lockUser(
    manager: EntityManager,
    userId: string,
  ): Promise<void> {
    const user = await manager.getRepository(User).findOne({
      where: { id: userId },
      lock: { mode: 'pessimistic_write' },
    });

    if (!user) {
      throw new NotFoundException('Usuario no encontrado');
    }

    if (!user.isActive) {
      throw new ConflictException('Usuario inactivo');
    }
  }

  async start(userId: string, dto: StartPomodoroDto): Promise<FocusSession> {
    return this.dataSource.transaction(async (manager) => {
      await this.lockUser(manager, userId);

      const skill = await manager.getRepository(Skill).findOneBy({
        id: dto.skillId,
        userId,
      });

      if (!skill || skill.archivedAt) {
        throw new NotFoundException('Skill no encontrada o archivada');
      }

      const sessionRepo = manager.getRepository(FocusSession);

      const running = await sessionRepo.findOneBy({
        userId,
        status: SessionStatus.RUNNING,
      });

      if (running) {
        throw new ConflictException('Ya existe un Pomodoro en ejecución');
      }

      const plantRepo = manager.getRepository(Plant);

      let plant = await plantRepo.findOneBy({
        userId,
        status: PlantStatus.ACTIVE,
      });

      if (!plant) {
        plant = await plantRepo.save(
          plantRepo.create({
            userId,
            species: 'basic',
            status: PlantStatus.ACTIVE,
            growthMinutes: 0,
          }),
        );
      }

      const plannedMinutes = dto.plannedMinutes ?? 25;
      const startedAt = new Date();

      const endsAt = new Date(startedAt.getTime() + plannedMinutes * 60_000);

      return sessionRepo.save(
        sessionRepo.create({
          userId,
          skillId: skill.id,
          plantId: plant.id,
          status: SessionStatus.RUNNING,
          plannedMinutes,
          creditedMinutes: 0,
          startedAt,
          endsAt,
          finishedAt: null,
        }),
      );
    });
  }

  async getActive(userId: string) {
    const session = await this.dataSource.getRepository(FocusSession).findOne({
      where: {
        userId,
        status: SessionStatus.RUNNING,
      },
      relations: { skill: true },
    });

    if (!session) {
      return null;
    }

    const remainingSeconds = Math.max(
      0,
      Math.ceil((session.endsAt.getTime() - Date.now()) / 1000),
    );

    return {
      session,
      remainingSeconds,
      readyToComplete: remainingSeconds === 0,
    };
  }

  async complete(userId: string, sessionId: string): Promise<FocusSession> {
    return this.dataSource.transaction(async (manager) => {
      await this.lockUser(manager, userId);

      const sessionRepo = manager.getRepository(FocusSession);

      const session = await sessionRepo.findOneBy({
        id: sessionId,
        userId,
      });

      if (!session) {
        throw new NotFoundException('Sesión no encontrada');
      }

      if (session.status === SessionStatus.COMPLETED) {
        return session;
      }

      if (session.status !== SessionStatus.RUNNING) {
        throw new ConflictException('La sesión no está en ejecución');
      }

      const now = new Date();

      if (now < session.endsAt) {
        throw new BadRequestException('El tiempo del Pomodoro aún no termina');
      }

      session.status = SessionStatus.COMPLETED;
      session.creditedMinutes = session.plannedMinutes;
      session.finishedAt = now;

      await sessionRepo.save(session);

      await manager
        .getRepository(Plant)
        .increment(
          { id: session.plantId, userId },
          'growthMinutes',
          session.creditedMinutes,
        );

      return session;
    });
  }

  async cancel(userId: string, sessionId: string): Promise<FocusSession> {
    return this.dataSource.transaction(async (manager) => {
      await this.lockUser(manager, userId);

      const repo = manager.getRepository(FocusSession);

      const session = await repo.findOneBy({
        id: sessionId,
        userId,
      });

      if (!session) {
        throw new NotFoundException('Sesión no encontrada');
      }

      if (session.status === SessionStatus.CANCELLED) {
        return session;
      }

      if (session.status === SessionStatus.COMPLETED) {
        throw new ConflictException(
          'No se puede cancelar una sesión completada',
        );
      }

      session.status = SessionStatus.CANCELLED;
      session.creditedMinutes = 0;
      session.finishedAt = new Date();

      return repo.save(session);
    });
  }

  async history(userId: string): Promise<FocusSession[]> {
    return this.dataSource.getRepository(FocusSession).find({
      where: { userId },
      relations: { skill: true },
      order: { startedAt: 'DESC' },
      take: 50,
    });
  }
}
