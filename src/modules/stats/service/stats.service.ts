import { Injectable, NotFoundException } from '@nestjs/common';

import { DataSource } from 'typeorm';

import { User } from '@database/entities/user.entity';
import { FocusSession } from '@database/entities/focus-session.entity';
import { Skill } from '@database/entities/skill.entity';

import { SessionStatus } from '@database/enum/sesion-status';

import { SkillStatsRow } from '@modules/stats/interfaces/skill-stats-row.interface';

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
}
