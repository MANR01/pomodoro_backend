import { Injectable, NotFoundException } from '@nestjs/common';

import { DataSource } from 'typeorm';

import { User } from '@database/entities/user.entity';
import { FocusSession } from '@database/entities/focus-session.entity';
import { Skill } from '@database/entities/skill.entity';
import { Plant } from '@database/entities/plant.entity';

import { SessionStatus } from '@database/enum/sesion-status';

import { SkillStatsRow } from '@modules/stats/interfaces/skill-stats-row.interface';

interface SkillDetailStatsRow {
  totalFocusedMinutes: string;
  completedSessions: string;
  partialSessions: string;
  cancelledSessions: string;
  totalSessions: string;
  averageFocusedMinutes: string | null;
  lastFinishedAt: Date | string | null;
}

@Injectable()
export class StatsService {
  constructor(private readonly dataSource: DataSource) {}

  async getSummary(userId: string) {
    const user = await this.dataSource
      .getRepository(User)
      .findOneBy({ id: userId });

    if (!user) {
      throw new NotFoundException('Usuario no encontrado');
    }

    const sessions = await this.dataSource.getRepository(FocusSession).find({
      where: { userId },
      select: {
        status: true,
        creditedMinutes: true,
      },
    });

    const skills = await this.dataSource.getRepository(Skill).find({
      where: { userId },
      select: {
        archivedAt: true,
      },
    });

    const totalFocusedMinutes = sessions.reduce(
      (sum, session) => sum + session.creditedMinutes,
      0,
    );

    const countByStatus = (status: SessionStatus): number =>
      sessions.filter((session) => session.status === status).length;

    return {
      totalFocusedMinutes,
      completedSessions: countByStatus(SessionStatus.COMPLETED),
      partialSessions: countByStatus(SessionStatus.PARTIAL),
      cancelledSessions: countByStatus(SessionStatus.CANCELLED),
      totalSessions: sessions.length,
      activeSkills: skills.filter((skill) => !skill.archivedAt).length,
    };
  }

  async getSkills(userId: string) {
    const user = await this.dataSource
      .getRepository(User)
      .findOneBy({ id: userId });

    if (!user) {
      throw new NotFoundException('Usuario no encontrado');
    }

    const rows = await this.dataSource
      .getRepository(Skill)
      .createQueryBuilder('skill')
      .leftJoin(
        FocusSession,
        'session',
        'session.skillId = skill.id AND session.userId = :userId',
        { userId },
      )
      .select('skill.id', 'skillId')
      .addSelect('skill.name', 'name')
      .addSelect('skill.archivedAt', 'archivedAt')
      .addSelect(
        `COALESCE(
        SUM(session.creditedMinutes) FILTER (
          WHERE session.status IN (:...creditedStatuses)
        ), 0
      )`,
        'totalFocusedMinutes',
      )
      .addSelect(
        `COUNT(session.id) FILTER (
        WHERE session.status = :completed
      )`,
        'completedSessions',
      )
      .addSelect(
        `COUNT(session.id) FILTER (
        WHERE session.status = :partial
      )`,
        'partialSessions',
      )
      .addSelect(
        `COUNT(session.id) FILTER (
        WHERE session.status = :cancelled
      )`,
        'cancelledSessions',
      )
      .addSelect('COUNT(session.id)', 'totalSessions')
      .where('skill.userId = :userId', { userId })
      .setParameters({
        creditedStatuses: [SessionStatus.COMPLETED, SessionStatus.PARTIAL],
        completed: SessionStatus.COMPLETED,
        partial: SessionStatus.PARTIAL,
        cancelled: SessionStatus.CANCELLED,
      })
      .groupBy('skill.id')
      .addGroupBy('skill.name')
      .addGroupBy('skill.archivedAt')
      .orderBy('skill.name', 'ASC')
      .getRawMany<SkillStatsRow>();

    return rows.map((row) => ({
      skillId: row.skillId,
      name: row.name,
      isArchived: row.archivedAt !== null,
      totalFocusedMinutes: Number(row.totalFocusedMinutes),
      completedSessions: Number(row.completedSessions),
      partialSessions: Number(row.partialSessions),
      cancelledSessions: Number(row.cancelledSessions),
      totalSessions: Number(row.totalSessions),
    }));
  }

  async getSkillDetail(userId: string, skillId: string) {
    const userRepo = this.dataSource.getRepository(User);
    const skillRepo = this.dataSource.getRepository(Skill);
    const sessionRepo = this.dataSource.getRepository(FocusSession);
    const plantRepo = this.dataSource.getRepository(Plant);

    const user = await userRepo.findOneBy({ id: userId });

    if (!user) {
      throw new NotFoundException('Usuario no encontrado');
    }

    const skill = await skillRepo.findOne({
      where: { id: skillId, userId },
    });

    if (!skill) {
      throw new NotFoundException(
        'La skill no existe o no pertenece al usuario',
      );
    }

    const stats = await sessionRepo
      .createQueryBuilder('session')
      .select(
        `COALESCE(
        SUM(session.creditedMinutes) FILTER (
          WHERE session.status IN (:...creditedStatuses)
        ), 0
      )`,
        'totalFocusedMinutes',
      )
      .addSelect(
        `COUNT(*) FILTER (
        WHERE session.status = :completed
      )`,
        'completedSessions',
      )
      .addSelect(
        `COUNT(*) FILTER (
        WHERE session.status = :partial
      )`,
        'partialSessions',
      )
      .addSelect(
        `COUNT(*) FILTER (
        WHERE session.status = :cancelled
      )`,
        'cancelledSessions',
      )
      .addSelect('COUNT(*)', 'totalSessions')
      .addSelect(
        `AVG(NULLIF(session.creditedMinutes, 0)) FILTER (
        WHERE session.status IN (:...creditedStatuses)
      )`,
        'averageFocusedMinutes',
      )
      .addSelect('MAX(session.finishedAt)', 'lastFinishedAt')
      .where('session.userId = :userId', { userId })
      .andWhere('session.skillId = :skillId', { skillId })
      .setParameters({
        creditedStatuses: [SessionStatus.COMPLETED, SessionStatus.PARTIAL],
        completed: SessionStatus.COMPLETED,
        partial: SessionStatus.PARTIAL,
        cancelled: SessionStatus.CANCELLED,
      })
      .getRawOne<SkillDetailStatsRow>();

    const plant = await plantRepo.findOne({
      where: { userId, skillId },
      relations: { plantSpecies: true },
    });

    const targetMinutes = plant?.plantSpecies?.targetMinutes ?? 0;
    const growthMinutes = plant?.growthMinutes ?? 0;

    const progressPercent =
      targetMinutes > 0
        ? Math.min(100, Math.round((growthMinutes / targetMinutes) * 100))
        : 0;

    const growthStage =
      progressPercent >= 100
        ? 'mature'
        : progressPercent >= 50
          ? 'young'
          : progressPercent >= 25
            ? 'sprout'
            : 'seed';

    return {
      skill: {
        id: skill.id,
        name: skill.name,
        description: skill.description,
        isArchived: skill.archivedAt !== null,
      },

      statistics: {
        totalFocusedMinutes: Number(stats?.totalFocusedMinutes ?? 0),
        completedSessions: Number(stats?.completedSessions ?? 0),
        partialSessions: Number(stats?.partialSessions ?? 0),
        cancelledSessions: Number(stats?.cancelledSessions ?? 0),
        totalSessions: Number(stats?.totalSessions ?? 0),
        averageFocusedMinutes: Number(
          Number(stats?.averageFocusedMinutes ?? 0).toFixed(2),
        ),
        lastFinishedAt: stats?.lastFinishedAt ?? null,
      },

      plant: plant
        ? {
            id: plant.id,
            species: {
              code: plant.plantSpecies.code,
              name: plant.plantSpecies.name,
            },
            status: plant.status,
            isSelected: plant.isSelected,
            growthMinutes: Math.min(growthMinutes, targetMinutes),
            targetMinutes,
            remainingMinutes: Math.max(0, targetMinutes - growthMinutes),
            progressPercent,
            growthStage,
          }
        : null,
    };
  }
}
