import { BadRequestException, NotFoundException } from '@nestjs/common';
import { DataSource, IsNull } from 'typeorm';

import { FocusSession } from '@database/entities/focus-session.entity';
import { Skill } from '@database/entities/skill.entity';
import { User } from '@database/entities/user.entity';
import { Plant } from '@database/entities/plant.entity';

import { SessionStatus } from '@database/enum/sesion-status';

import { StatsService } from './stats.service';

describe('StatsService', () => {
  const userId = '5e201dfc-634c-462d-9f1c-d1cc55f63393';

  const userRepo = {
    findOneBy: jest.fn(),
  };

  const sessionRepo = {
    find: jest.fn(),
    createQueryBuilder: jest.fn(() => detailQueryBuilder),
  };

  const queryBuilder = {
    leftJoin: jest.fn().mockReturnThis(),
    select: jest.fn().mockReturnThis(),
    addSelect: jest.fn().mockReturnThis(),
    where: jest.fn().mockReturnThis(),
    setParameters: jest.fn().mockReturnThis(),
    groupBy: jest.fn().mockReturnThis(),
    addGroupBy: jest.fn().mockReturnThis(),
    orderBy: jest.fn().mockReturnThis(),
    getRawMany: jest.fn(),
  };

  const skillRepo = {
    count: jest.fn(),
    find: jest.fn(),
    findOne: jest.fn(),
    createQueryBuilder: jest.fn(() => queryBuilder),
  };

  const detailQueryBuilder = {
    select: jest.fn().mockReturnThis(),
    addSelect: jest.fn().mockReturnThis(),
    where: jest.fn().mockReturnThis(),
    andWhere: jest.fn().mockReturnThis(),
    setParameters: jest.fn().mockReturnThis(),
    getRawOne: jest.fn(),
  };

  const plantRepo = {
    findOne: jest.fn(),
  };

  const dailyQueryBuilder = {
    select: jest.fn().mockReturnThis(),
    addSelect: jest.fn().mockReturnThis(),
    where: jest.fn().mockReturnThis(),
    andWhere: jest.fn().mockReturnThis(),
    setParameters: jest.fn().mockReturnThis(),
    groupBy: jest.fn().mockReturnThis(),
    orderBy: jest.fn().mockReturnThis(),
    getRawMany: jest.fn(),
  };

  const dataSource = {
    getRepository: jest.fn((entity: unknown) => {
      if (entity === User) return userRepo;
      if (entity === FocusSession) return sessionRepo;
      if (entity === Skill) return skillRepo;
      if (entity === Plant) return plantRepo;

      throw new Error('Entidad no configurada');
    }),
  };

  const service = new StatsService(dataSource as unknown as DataSource);

  beforeEach(() => {
    jest.clearAllMocks();

    userRepo.findOneBy.mockResolvedValue({
      id: userId,
      isActive: true,
    });

    sessionRepo.find.mockResolvedValue([]);
    skillRepo.find.mockResolvedValue([]);
    skillRepo.count.mockResolvedValue(0);

    queryBuilder.getRawMany.mockResolvedValue([]);

    skillRepo.findOne.mockResolvedValue({
      id: 'd1425ed1-0287-467f-b32c-697c62b055ce',
      userId,
      name: 'Correr 300m',
      description: 'Ejercicio del dia',
      archivedAt: null,
    });

    plantRepo.findOne.mockResolvedValue(null);

    detailQueryBuilder.getRawOne.mockResolvedValue({
      totalFocusedMinutes: '0',
      completedSessions: '0',
      partialSessions: '0',
      cancelledSessions: '0',
      totalSessions: '0',
      averageFocusedMinutes: null,
      lastFinishedAt: null,
    });

    sessionRepo.createQueryBuilder.mockReturnValue(detailQueryBuilder);
    dailyQueryBuilder.getRawMany.mockResolvedValue([]);
  });

  it('debe estar definido', () => {
    expect(service).toBeDefined();
  });

  it('responde 404 si el usuario no existe', async () => {
    userRepo.findOneBy.mockResolvedValue(null);

    await expect(service.getSummary(userId)).rejects.toBeInstanceOf(
      NotFoundException,
    );

    expect(sessionRepo.find).not.toHaveBeenCalled();
  });

  it('devuelve estadísticas en cero sin sesiones', async () => {
    const result = await service.getSummary(userId);

    expect(result).toEqual({
      totalFocusedMinutes: 0,
      completedSessions: 0,
      partialSessions: 0,
      cancelledSessions: 0,
      totalSessions: 0,
      activeSkills: 0,
    });
  });

  it('suma el tiempo acreditado y clasifica las sesiones', async () => {
    sessionRepo.find.mockResolvedValue([
      {
        status: SessionStatus.COMPLETED,
        creditedMinutes: 45,
      },
      {
        status: SessionStatus.COMPLETED,
        creditedMinutes: 1,
      },
      {
        status: SessionStatus.PARTIAL,
        creditedMinutes: 3,
      },
      {
        status: SessionStatus.CANCELLED,
        creditedMinutes: 0,
      },
    ]);

    skillRepo.count.mockResolvedValue(2);

    const result = await service.getSummary(userId);

    expect(result).toEqual({
      totalFocusedMinutes: 49,
      completedSessions: 2,
      partialSessions: 1,
      cancelledSessions: 1,
      totalSessions: 4,
      activeSkills: 2,
    });
  });

  it('consulta únicamente las sesiones del usuario', async () => {
    await service.getSummary(userId);

    expect(sessionRepo.find).toHaveBeenCalledWith({
      where: { userId },
      select: {
        status: true,
        creditedMinutes: true,
      },
    });

    expect(skillRepo.count).toHaveBeenCalledWith({
      where: { userId, archivedAt: IsNull() },
    });
  });

  it('cuenta skills activas con archivedAt nulo y sin depender de sesiones', async () => {
    skillRepo.count.mockResolvedValue(1);

    const result = await service.getSummary(userId);

    expect(result.totalFocusedMinutes).toBe(0);
    expect(result.activeSkills).toBe(1);
    expect(skillRepo.count).toHaveBeenCalledWith({
      where: { userId, archivedAt: IsNull() },
    });
  });

  describe('getSkills', () => {
    it('devuelve una lista vacía cuando no hay skills', async () => {
      const result = await service.getSkills(userId);

      expect(result).toEqual([]);
    });

    it('agrupa minutos y sesiones por skill', async () => {
      queryBuilder.getRawMany.mockResolvedValue([
        {
          skillId: 'skill-1',
          name: 'Leer 3 hojas',
          archivedAt: null,
          totalFocusedMinutes: '5',
          completedSessions: '2',
          partialSessions: '1',
          cancelledSessions: '3',
          totalSessions: '6',
        },
        {
          skillId: 'skill-2',
          name: 'Correr 300m',
          archivedAt: null,
          totalFocusedMinutes: '45',
          completedSessions: '1',
          partialSessions: '0',
          cancelledSessions: '0',
          totalSessions: '1',
        },
      ]);

      const result = await service.getSkills(userId);

      expect(result).toHaveLength(2);
      expect(result[0].totalFocusedMinutes).toBe(5);
      expect(result[1].totalFocusedMinutes).toBe(45);

      expect(
        result.reduce((sum, skill) => sum + skill.totalFocusedMinutes, 0),
      ).toBe(50);
    });

    it('conserva las skills archivadas', async () => {
      queryBuilder.getRawMany.mockResolvedValue([
        {
          skillId: 'skill-1',
          name: 'Lectura',
          archivedAt: new Date(),
          totalFocusedMinutes: '20',
          completedSessions: '1',
          partialSessions: '0',
          cancelledSessions: '0',
          totalSessions: '1',
        },
      ]);

      const result = await service.getSkills(userId);

      expect(result[0].isArchived).toBe(true);
    });

    it('responde 404 cuando el usuario no existe', async () => {
      userRepo.findOneBy.mockResolvedValue(null);

      await expect(service.getSkills(userId)).rejects.toBeInstanceOf(
        NotFoundException,
      );

      expect(skillRepo.createQueryBuilder).not.toHaveBeenCalled();
    });
  });

  describe('getSkillDetail', () => {
    const skillId = 'd1425ed1-0287-467f-b32c-697c62b055ce';

    it('devuelve el detalle sin sesiones ni planta', async () => {
      const result = await service.getSkillDetail(userId, skillId);

      expect(result.statistics.totalFocusedMinutes).toBe(0);
      expect(result.statistics.totalSessions).toBe(0);
      expect(result.statistics.averageFocusedMinutes).toBe(0);
      expect(result.statistics.lastFinishedAt).toBeNull();
      expect(result.plant).toBeNull();
    });

    it('calcula estadísticas y crecimiento de la planta', async () => {
      detailQueryBuilder.getRawOne.mockResolvedValue({
        totalFocusedMinutes: '45',
        completedSessions: '1',
        partialSessions: '0',
        cancelledSessions: '0',
        totalSessions: '1',
        averageFocusedMinutes: '45',
        lastFinishedAt: '2026-12-04T20:39:33.346Z',
      });

      plantRepo.findOne.mockResolvedValue({
        id: 'plant-1',
        status: 'active',
        isSelected: true,
        growthMinutes: 45,
        plantSpecies: {
          code: 'sunflower',
          name: 'Girasol',
          targetMinutes: 120,
        },
      });

      const result = await service.getSkillDetail(userId, skillId);

      expect(result.statistics.totalFocusedMinutes).toBe(45);
      expect(result.statistics.completedSessions).toBe(1);
      expect(result.plant?.growthMinutes).toBe(45);
      expect(result.plant?.targetMinutes).toBe(120);
      expect(result.plant?.remainingMinutes).toBe(75);
      expect(result.plant?.progressPercent).toBe(38);
      expect(result.plant?.growthStage).toBe('sprout');
    });

    it('limita visualmente el crecimiento de una planta madura', async () => {
      plantRepo.findOne.mockResolvedValue({
        id: 'plant-1',
        status: 'completed',
        isSelected: true,
        growthMinutes: 120,
        plantSpecies: {
          code: 'sunflower',
          name: 'Girasol',
          targetMinutes: 120,
        },
      });

      detailQueryBuilder.getRawOne.mockResolvedValue({
        totalFocusedMinutes: '200',
        completedSessions: '8',
        partialSessions: '0',
        cancelledSessions: '0',
        totalSessions: '8',
        averageFocusedMinutes: '25',
        lastFinishedAt: null,
      });

      const result = await service.getSkillDetail(userId, skillId);

      expect(result.statistics.totalFocusedMinutes).toBe(200);
      expect(result.plant?.growthMinutes).toBe(120);
      expect(result.plant?.progressPercent).toBe(100);
      expect(result.plant?.remainingMinutes).toBe(0);
      expect(result.plant?.growthStage).toBe('mature');
    });

    it('rechaza una skill inexistente o ajena al usuario', async () => {
      skillRepo.findOne.mockResolvedValue(null);

      await expect(
        service.getSkillDetail(userId, skillId),
      ).rejects.toBeInstanceOf(NotFoundException);

      expect(plantRepo.findOne).not.toHaveBeenCalled();
    });

    it('rechaza un usuario inexistente', async () => {
      userRepo.findOneBy.mockResolvedValue(null);

      await expect(
        service.getSkillDetail(userId, skillId),
      ).rejects.toBeInstanceOf(NotFoundException);
    });
  });

  describe('SQL de estadísticas', () => {
    const selectedSql = (
      selectMock: jest.Mock,
      addSelectMock: jest.Mock,
    ): string => {
      const calls = [
        ...(selectMock.mock.calls as unknown[][]),
        ...(addSelectMock.mock.calls as unknown[][]),
      ];

      return calls
        .map((args) => args[0])
        .filter((value): value is string => typeof value === 'string')
        .join(' ');
    };

    it('usa columnas SQL reales en las agregaciones por skill', async () => {
      await service.getSkills(userId);

      const sql = selectedSql(queryBuilder.select, queryBuilder.addSelect);
      expect(sql).toContain('"session"."credited_minutes"');
      expect(sql).toContain('"session"."status"');
      expect(sql).not.toContain('session.creditedMinutes');
    });

    it('usa columnas SQL reales en el detalle de la skill', async () => {
      await service.getSkillDetail(
        userId,
        'd1425ed1-0287-467f-b32c-697c62b055ce',
      );

      const sql = selectedSql(
        detailQueryBuilder.select,
        detailQueryBuilder.addSelect,
      );
      expect(sql).toContain('"session"."credited_minutes"');
      expect(sql).toContain('"session"."finished_at"');
      expect(sql).not.toContain('session.creditedMinutes');
    });

    it('usa columnas SQL reales en la actividad diaria', async () => {
      sessionRepo.createQueryBuilder.mockReturnValue(dailyQueryBuilder);
      await service.getDaily(userId, '2026-12-01', '2026-12-07');

      const sql = selectedSql(
        dailyQueryBuilder.select,
        dailyQueryBuilder.addSelect,
      );
      expect(sql).toContain('"session"."credited_minutes"');
      expect(sql).toContain('"session"."finished_at"');
      expect(sql).not.toContain('session.creditedMinutes');
    });
  });

  describe('getDaily', () => {
    beforeEach(() => {
      sessionRepo.createQueryBuilder.mockReturnValue(dailyQueryBuilder);
    });

    it('incluye días sin actividad con cero minutos', async () => {
      dailyQueryBuilder.getRawMany.mockResolvedValue([
        {
          day: '2026-12-03',
          focusedMinutes: '5',
          completedSessions: '2',
          partialSessions: '1',
          cancelledSessions: '3',
        },
        {
          day: '2026-12-04',
          focusedMinutes: '45',
          completedSessions: '1',
          partialSessions: '0',
          cancelledSessions: '0',
        },
      ]);

      const result = await service.getDaily(userId, '2026-12-02', '2026-12-05');

      expect(result.totalFocusedMinutes).toBe(50);
      expect(result.timeZone).toBe('America/Mexico_City');
      expect(result.days).toHaveLength(4);

      expect(result.days[0]).toEqual({
        date: '2026-12-02',
        focusedMinutes: 0,
        completedSessions: 0,
        partialSessions: 0,
        cancelledSessions: 0,
      });

      expect(result.days[1].focusedMinutes).toBe(5);
      expect(result.days[2].focusedMinutes).toBe(45);
      expect(result.days[3].focusedMinutes).toBe(0);
    });

    it('devuelve cero cuando no existen sesiones', async () => {
      const result = await service.getDaily(userId, '2026-12-01', '2026-12-03');

      expect(result.totalFocusedMinutes).toBe(0);
      expect(result.days).toHaveLength(3);
      expect(result.days.every((day) => day.focusedMinutes === 0)).toBe(true);
    });

    it('rechaza una fecha inexistente', async () => {
      await expect(
        service.getDaily(userId, '2026-02-30', '2026-03-02'),
      ).rejects.toBeInstanceOf(BadRequestException);
    });

    it('rechaza un rango invertido', async () => {
      await expect(
        service.getDaily(userId, '2026-12-08', '2026-12-01'),
      ).rejects.toBeInstanceOf(BadRequestException);
    });

    it('rechaza rangos superiores a 90 días', async () => {
      await expect(
        service.getDaily(userId, '2026-01-01', '2026-07-01'),
      ).rejects.toBeInstanceOf(BadRequestException);
    });

    it('rechaza un usuario inexistente', async () => {
      userRepo.findOneBy.mockResolvedValue(null);

      await expect(
        service.getDaily(userId, '2026-12-01', '2026-12-07'),
      ).rejects.toBeInstanceOf(NotFoundException);

      expect(sessionRepo.createQueryBuilder).not.toHaveBeenCalled();
    });
  });
});
