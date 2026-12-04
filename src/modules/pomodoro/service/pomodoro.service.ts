import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';

import { DataSource, EntityManager } from 'typeorm';

import { FocusSession } from '@database/entities/focus-session.entity';
import { Plant } from '@database/entities/plant.entity';
import { Skill } from '@database/entities/skill.entity';
import { User } from '@database/entities/user.entity';

import { PlantStatus } from '@database/enum/plant.status';
import { SessionStatus } from '@database/enum/sesion-status';

import { StartPomodoroDto } from '@modules/pomodoro/dto/pomodoro.dto';

import {
  MAX_PAUSE_SECONDS,
  calculateBreakMinutes,
  elapsedSeconds,
} from '@modules/pomodoro/utils/pomodoro-time.utils';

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
    if (!user) throw new NotFoundException('Usuario no encontrado');
    if (!user.isActive) throw new ConflictException('Usuario inactivo');
  }

  private async findActive(manager: EntityManager, userId: string) {
    return manager.getRepository(FocusSession).findOne({
      where: [
        { userId, status: SessionStatus.RUNNING },
        { userId, status: SessionStatus.PAUSED },
      ],
    });
  }

  private getFocusedSeconds(session: FocusSession, now: Date): number {
    const target = session.plannedMinutes * 60;
    if (session.status !== SessionStatus.RUNNING || !session.segmentStartedAt) {
      return Math.max(0, Math.min(target, session.focusedSeconds));
    }
    return Math.max(
      0,
      Math.min(
        target,
        session.focusedSeconds + elapsedSeconds(session.segmentStartedAt, now),
      ),
    );
  }

  /** Debe invocarse bajo bloqueo del usuario, dentro de la misma transacción. */
  private async settleSession(
    manager: EntityManager,
    session: FocusSession,
    now: Date,
  ): Promise<FocusSession> {
    const target = session.plannedMinutes * 60;
    const seconds = this.getFocusedSeconds(session, now);

    if (session.status === SessionStatus.RUNNING && seconds >= target) {
      session.status = SessionStatus.COMPLETED;
      session.focusedSeconds = target;
      session.creditedMinutes = session.plannedMinutes;
      session.finishedAt = session.endsAt;
      session.segmentStartedAt = null;
      session.pausedAt = null;
      await manager.getRepository(FocusSession).save(session);
      await this.creditPlant(manager, session, session.creditedMinutes);
    } else if (
      session.status === SessionStatus.PAUSED &&
      session.pausedAt &&
      elapsedSeconds(session.pausedAt, now) >= MAX_PAUSE_SECONDS
    ) {
      const pauseDeadline = new Date(
        session.pausedAt.getTime() + MAX_PAUSE_SECONDS * 1000,
      );
      session.focusedSeconds = seconds;
      session.segmentStartedAt = null;
      session.pausedAt = null;
      session.finishedAt = pauseDeadline;
      session.creditedMinutes = Math.floor(seconds / 60);
      session.status =
        session.creditedMinutes > 0
          ? SessionStatus.PARTIAL
          : SessionStatus.CANCELLED;
      await manager.getRepository(FocusSession).save(session);
      if (session.creditedMinutes > 0) {
        await this.creditPlant(manager, session, session.creditedMinutes);
      }
    }
    return session;
  }

  /**
   * Credita el tiempo completo a la sesión, pero limita el crecimiento
   * visual de la planta a la meta de su especie. Se ejecuta bajo bloqueo
   * del usuario y dentro de la transacción de cierre de la sesión.
   */
  private async creditPlant(
    manager: EntityManager,
    session: FocusSession,
    creditedMinutes: number,
  ): Promise<void> {
    if (creditedMinutes <= 0) return;
    const plants = manager.getRepository(Plant);
    const plant = await plants.findOne({
      where: {
        id: session.plantId,
        userId: session.userId,
        skillId: session.skillId,
      },
      relations: { plantSpecies: true },
    });
    if (!plant || !plant.plantSpecies) {
      throw new ConflictException('No se encontró la planta de esta skill');
    }
    const target = plant.plantSpecies.targetMinutes;
    plant.growthMinutes = Math.min(
      target,
      Math.max(0, plant.growthMinutes) + creditedMinutes,
    );
    if (plant.growthMinutes >= target) {
      plant.status = PlantStatus.COMPLETED;
    }
    await plants.save(plant);
  }

  async start(userId: string, dto: StartPomodoroDto): Promise<FocusSession> {
    return this.dataSource.transaction(async (manager) => {
      await this.lockUser(manager, userId);
      const skill = await manager
        .getRepository(Skill)
        .findOneBy({ id: dto.skillId, userId });
      if (!skill || skill.archivedAt) {
        throw new NotFoundException('Skill no encontrada o archivada');
      }
      const active = await this.findActive(manager, userId);
      if (active) {
        await this.settleSession(manager, active, new Date());
        if (
          active.status === SessionStatus.RUNNING ||
          active.status === SessionStatus.PAUSED
        ) {
          throw new ConflictException('Ya existe un Pomodoro activo o pausado');
        }
      }

      const plantRepo = manager.getRepository(Plant);

      const plant = await plantRepo.findOneBy({
        userId,
        isSelected: true,
      });

      if (!plant) {
        throw new ConflictException(
          'Selecciona una planta antes de iniciar el Pomodoro',
        );
      }

      if (plant.skillId !== skill.id) {
        throw new ConflictException('La planta activa pertenece a otra skill');
      }

      const startedAt = new Date();
      const plannedMinutes = dto.plannedMinutes ?? 25;
      return manager.getRepository(FocusSession).save(
        manager.getRepository(FocusSession).create({
          userId,
          skillId: skill.id,
          plantId: plant.id,
          status: SessionStatus.RUNNING,
          plannedMinutes,
          creditedMinutes: 0,
          focusedSeconds: 0,
          startedAt,
          segmentStartedAt: startedAt,
          endsAt: new Date(startedAt.getTime() + plannedMinutes * 60_000),
          pausedAt: null,
          finishedAt: null,
        }),
      );
    });
  }

  async getActive(userId: string) {
    return this.dataSource.transaction(async (manager) => {
      await this.lockUser(manager, userId);
      const session = await manager.getRepository(FocusSession).findOne({
        where: [
          { userId, status: SessionStatus.RUNNING },
          { userId, status: SessionStatus.PAUSED },
        ],
        relations: { skill: true },
      });
      if (!session) return null;
      const now = new Date();
      await this.settleSession(manager, session, now);
      if (
        session.status !== SessionStatus.RUNNING &&
        session.status !== SessionStatus.PAUSED
      ) {
        return {
          session: null,
          lastSettledSession: session,
          remainingSeconds: 0,
          pauseRemainingSeconds: null,
          recommendedBreakMinutes:
            session.creditedMinutes > 0
              ? calculateBreakMinutes(session.creditedMinutes)
              : null,
        };
      }
      return {
        session,
        remainingSeconds: Math.max(
          0,
          session.plannedMinutes * 60 - this.getFocusedSeconds(session, now),
        ),
        pauseRemainingSeconds:
          session.status === SessionStatus.PAUSED && session.pausedAt
            ? Math.max(
                0,
                MAX_PAUSE_SECONDS - elapsedSeconds(session.pausedAt, now),
              )
            : null,
      };
    });
  }

  /** Compatibilidad con el controlador existente. La acreditación pasa por settleSession. */
  async complete(userId: string, sessionId: string): Promise<FocusSession> {
    return this.dataSource.transaction(async (manager) => {
      await this.lockUser(manager, userId);
      const session = await manager
        .getRepository(FocusSession)
        .findOneBy({ id: sessionId, userId });
      if (!session) throw new NotFoundException('Sesión no encontrada');
      if (session.status === SessionStatus.COMPLETED) return session;
      if (session.status !== SessionStatus.RUNNING) {
        throw new ConflictException('La sesión no está en ejecución');
      }
      if (
        this.getFocusedSeconds(session, new Date()) <
        session.plannedMinutes * 60
      ) {
        throw new BadRequestException('El tiempo del Pomodoro aún no termina');
      }
      return this.settleSession(manager, session, new Date());
    });
  }

  async pause(userId: string, sessionId: string): Promise<FocusSession> {
    return this.dataSource.transaction(async (manager) => {
      await this.lockUser(manager, userId);

      const repo = manager.getRepository(FocusSession);
      const session = await repo.findOneBy({ id: sessionId, userId });
      if (!session) throw new NotFoundException('Sesión no encontrada');
      const now = new Date();
      await this.settleSession(manager, session, now);
      if (session.status === SessionStatus.COMPLETED) return session;
      if (session.status !== SessionStatus.RUNNING) {
        throw new ConflictException('La sesión no se puede pausar');
      }

      session.focusedSeconds = this.getFocusedSeconds(session, now);
      session.status = SessionStatus.PAUSED;
      session.pausedAt = now;
      session.segmentStartedAt = null;

      return repo.save(session);
    });
  }

  async resume(userId: string, sessionId: string): Promise<FocusSession> {
    return this.dataSource.transaction(async (manager) => {
      await this.lockUser(manager, userId);

      const repo = manager.getRepository(FocusSession);
      const session = await repo.findOneBy({ id: sessionId, userId });
      if (!session) throw new NotFoundException('Sesión no encontrada');
      const now = new Date();
      await this.settleSession(manager, session, now);
      if (
        session.status === SessionStatus.COMPLETED ||
        session.status === SessionStatus.PARTIAL ||
        session.status === SessionStatus.CANCELLED
      )
        return session;
      if (session.status !== SessionStatus.PAUSED) {
        throw new ConflictException('La sesión no puede reanudarse');
      }

      const remainingSeconds =
        session.plannedMinutes * 60 - session.focusedSeconds;

      session.status = SessionStatus.RUNNING;
      session.segmentStartedAt = now;
      session.pausedAt = null;
      session.endsAt = new Date(now.getTime() + remainingSeconds * 1000);

      return repo.save(session);
    });
  }

  async finishEarly(
    userId: string,
    sessionId: string,
  ): Promise<{
    session: FocusSession;
    recommendedBreakMinutes: number;
  }> {
    return this.dataSource.transaction(async (manager) => {
      await this.lockUser(manager, userId);
      const repo = manager.getRepository(FocusSession);
      const session = await repo.findOneBy({ id: sessionId, userId });
      if (!session) throw new NotFoundException('Sesión no encontrada');
      const now = new Date();
      await this.settleSession(manager, session, now);
      if (
        session.status === SessionStatus.COMPLETED ||
        session.status === SessionStatus.PARTIAL
      ) {
        return {
          session,
          recommendedBreakMinutes: calculateBreakMinutes(
            session.creditedMinutes,
          ),
        };
      }
      if (
        session.status !== SessionStatus.RUNNING &&
        session.status !== SessionStatus.PAUSED
      ) {
        throw new ConflictException('La sesión no se puede finalizar');
      }
      const seconds = this.getFocusedSeconds(session, now);
      const creditedMinutes = Math.floor(seconds / 60);
      if (creditedMinutes < 1) {
        throw new BadRequestException(
          'Se requiere al menos un minuto de concentración',
        );
      }
      session.status = SessionStatus.PARTIAL;
      session.focusedSeconds = seconds;
      session.creditedMinutes = creditedMinutes;
      session.finishedAt = now;
      session.segmentStartedAt = null;
      session.pausedAt = null;
      await repo.save(session);
      await this.creditPlant(manager, session, creditedMinutes);
      return {
        session,
        recommendedBreakMinutes: calculateBreakMinutes(creditedMinutes),
      };
    });
  }

  async cancel(userId: string, sessionId: string): Promise<FocusSession> {
    return this.dataSource.transaction(async (manager) => {
      await this.lockUser(manager, userId);
      const repo = manager.getRepository(FocusSession);
      const session = await repo.findOneBy({ id: sessionId, userId });
      if (!session) throw new NotFoundException('Sesión no encontrada');
      const now = new Date();
      await this.settleSession(manager, session, now);
      if (
        session.status === SessionStatus.COMPLETED ||
        session.status === SessionStatus.PARTIAL ||
        session.status === SessionStatus.CANCELLED
      )
        return session;
      const focusedSeconds = this.getFocusedSeconds(session, now);
      session.status = SessionStatus.CANCELLED;
      session.creditedMinutes = 0;
      session.finishedAt = now;
      session.focusedSeconds = focusedSeconds;
      session.segmentStartedAt = null;
      session.pausedAt = null;
      return repo.save(session);
    });
  }

  async history(userId: string): Promise<FocusSession[]> {
    await this.getActive(userId);
    return this.dataSource.getRepository(FocusSession).find({
      where: { userId },
      relations: { skill: true },
      order: { startedAt: 'DESC' },
      take: 50,
    });
  }
}
