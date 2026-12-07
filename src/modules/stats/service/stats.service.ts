import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';

import { DataSource } from 'typeorm';

import { User } from '@database/entities/user.entity';
import { FocusSession } from '@database/entities/focus-session.entity';
import { Skill } from '@database/entities/skill.entity';
import { Plant } from '@database/entities/plant.entity';

import { SessionStatus } from '@database/enum/sesion-status';

import { SkillStatsRow } from '@modules/stats/interfaces/skill-stats-row.interface';
import { SkillDetailStatsRow } from '@modules/stats/interfaces/skill-detail-stats-row';
import { DailyStatsRow } from '@modules/stats/interfaces/daily-stats-row';

import {
  parseStatsDate,
  formatStatsDate,
  addStatsDays,
  getMexicoToday,
  DAY_MS,
  STATS_TIME_ZONE,
  MAX_DAILY_RANGE,
} from '@modules/stats/service/dates-format/dates';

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
        '"session"."skill_id" = "skill"."id" AND "session"."user_id" = :userId',
        { userId },
      )
      .select('"skill"."id"', 'skillId')
      .addSelect('"skill"."name"', 'name')
      .addSelect('"skill"."archived_at"', 'archivedAt')
      .addSelect(
        `COALESCE(
        SUM("session"."credited_minutes") FILTER (
          WHERE "session"."status" IN (:...creditedStatuses)
        ), 0
      )`,
        'totalFocusedMinutes',
      )
      .addSelect(
        `COUNT("session"."id") FILTER (
        WHERE "session"."status" = :completed
      )`,
        'completedSessions',
      )
      .addSelect(
        `COUNT("session"."id") FILTER (
        WHERE "session"."status" = :partial
      )`,
        'partialSessions',
      )
      .addSelect(
        `COUNT("session"."id") FILTER (
        WHERE "session"."status" = :cancelled
      )`,
        'cancelledSessions',
      )
      .addSelect('COUNT("session"."id")', 'totalSessions')
      .where('"skill"."user_id" = :userId', { userId })
      .setParameters({
        creditedStatuses: [SessionStatus.COMPLETED, SessionStatus.PARTIAL],
        completed: SessionStatus.COMPLETED,
        partial: SessionStatus.PARTIAL,
        cancelled: SessionStatus.CANCELLED,
      })
      .groupBy('"skill"."id"')
      .addGroupBy('"skill"."name"')
      .addGroupBy('"skill"."archived_at"')
      .orderBy('"skill"."name"', 'ASC')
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
        SUM("session"."credited_minutes") FILTER (
          WHERE "session"."status" IN (:...creditedStatuses)
        ), 0
      )`,
        'totalFocusedMinutes',
      )
      .addSelect(
        `COUNT(*) FILTER (
        WHERE "session"."status" = :completed
      )`,
        'completedSessions',
      )
      .addSelect(
        `COUNT(*) FILTER (
        WHERE "session"."status" = :partial
      )`,
        'partialSessions',
      )
      .addSelect(
        `COUNT(*) FILTER (
        WHERE "session"."status" = :cancelled
      )`,
        'cancelledSessions',
      )
      .addSelect('COUNT(*)', 'totalSessions')
      .addSelect(
        `AVG(NULLIF("session"."credited_minutes", 0)) FILTER (
        WHERE "session"."status" IN (:...creditedStatuses)
      )`,
        'averageFocusedMinutes',
      )
      .addSelect('MAX("session"."finished_at")', 'lastFinishedAt')
      .where('"session"."user_id" = :userId', { userId })
      .andWhere('"session"."skill_id" = :skillId', { skillId })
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

  async getDaily(userId: string, from?: string, to?: string) {
    const today = getMexicoToday();

    const endDate = parseStatsDate(to ?? today);
    const startDate = from ? parseStatsDate(from) : addStatsDays(endDate, -6);

    const days =
      Math.round((endDate.getTime() - startDate.getTime()) / DAY_MS) + 1;

    if (days < 1) {
      throw new BadRequestException(
        'La fecha inicial no puede ser posterior a la final',
      );
    }

    if (days > MAX_DAILY_RANGE) {
      throw new BadRequestException('El rango máximo permitido es de 90 días');
    }

    const user = await this.dataSource
      .getRepository(User)
      .findOneBy({ id: userId });

    if (!user) {
      throw new NotFoundException('Usuario no encontrado');
    }

    const fromDate = formatStatsDate(startDate);
    const toDate = formatStatsDate(endDate);

    const rows = await this.dataSource
      .getRepository(FocusSession)
      .createQueryBuilder('session')
      .select(
        `TO_CHAR(
        "session"."finished_at" AT TIME ZONE :timeZone,
        'YYYY-MM-DD'
      )`,
        'day',
      )
      .addSelect(
        `COALESCE(
        SUM(
          CASE
            WHEN "session"."status" IN (:...creditedStatuses)
            THEN "session"."credited_minutes"
            ELSE 0
          END
        ), 0
      )`,
        'focusedMinutes',
      )
      .addSelect(
        `COUNT(*) FILTER (
        WHERE "session"."status" = :completed
      )`,
        'completedSessions',
      )
      .addSelect(
        `COUNT(*) FILTER (
        WHERE "session"."status" = :partial
      )`,
        'partialSessions',
      )
      .addSelect(
        `COUNT(*) FILTER (
        WHERE "session"."status" = :cancelled
      )`,
        'cancelledSessions',
      )
      .where('"session"."user_id" = :userId', { userId })
      .andWhere('"session"."status" IN (:...terminalStatuses)')
      .andWhere('"session"."finished_at" IS NOT NULL')
      .andWhere(
        `CAST(
        "session"."finished_at" AT TIME ZONE :timeZone
        AS date
      ) BETWEEN CAST(:fromDate AS date)
        AND CAST(:toDate AS date)`,
      )
      .setParameters({
        timeZone: STATS_TIME_ZONE,
        fromDate,
        toDate,
        terminalStatuses: [
          SessionStatus.COMPLETED,
          SessionStatus.PARTIAL,
          SessionStatus.CANCELLED,
        ],
        creditedStatuses: [SessionStatus.COMPLETED, SessionStatus.PARTIAL],
        completed: SessionStatus.COMPLETED,
        partial: SessionStatus.PARTIAL,
        cancelled: SessionStatus.CANCELLED,
      })
      .groupBy('day')
      .orderBy('day', 'ASC')
      .getRawMany<DailyStatsRow>();

    const byDay = new Map(rows.map((row) => [row.day, row]));

    const data = Array.from({ length: days }, (_, index) => {
      const date = formatStatsDate(addStatsDays(startDate, index));

      const row = byDay.get(date);

      return {
        date,
        focusedMinutes: Number(row?.focusedMinutes ?? 0),
        completedSessions: Number(row?.completedSessions ?? 0),
        partialSessions: Number(row?.partialSessions ?? 0),
        cancelledSessions: Number(row?.cancelledSessions ?? 0),
      };
    });

    return {
      from: fromDate,
      to: toDate,
      timeZone: STATS_TIME_ZONE,
      totalFocusedMinutes: data.reduce(
        (total, day) => total + day.focusedMinutes,
        0,
      ),
      days: data,
    };
  }
}
