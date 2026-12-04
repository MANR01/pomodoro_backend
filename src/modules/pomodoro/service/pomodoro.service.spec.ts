import {
  BadRequestException,
  ConflictException,
  NotFoundException,
} from '@nestjs/common';

import { DataSource, EntityManager } from 'typeorm';

import { FocusSession } from '@database/entities/focus-session.entity';
import { Plant } from '@database/entities/plant.entity';
import { Skill } from '@database/entities/skill.entity';
import { User } from '@database/entities/user.entity';

import { PlantStatus } from '@database/enum/plant.status';
import { SessionStatus } from '@database/enum/sesion-status';

import { MAX_PAUSE_SECONDS } from '@modules/pomodoro/utils/pomodoro-time.utils';

import { PomodoroService } from './pomodoro.service';

describe('PomodoroService', () => {
  const userId = '8b95718e-5c93-4326-a9cc-8852995fd61d';
  const skillId = 'cb7d4804-0b41-4cb0-9621-91b30c313a67';
  const sessionId = '4c957ea4-a347-4ccb-9e09-d24df3ca25b5';
  const plantId = 'cd50dcd3-95f2-4c65-99e9-4bf6597e3ab4';

  type SessionFixture = {
    id?: string;
    userId: string;
    skillId: string;
    plantId: string;
    status: SessionStatus;
    plannedMinutes: number;
    creditedMinutes: number;
    focusedSeconds: number;
    segmentStartedAt: Date | null;
    pausedAt: Date | null;
    startedAt: Date;
    endsAt: Date;
    finishedAt: Date | null;
  };
  type PlantFixture = {
    id?: string;
    userId: string;
    species: string;
    status: PlantStatus;
    growthMinutes: number;
    skillId: string;
    isSelected: boolean;
    plantSpecies: { targetMinutes: number };
  };

  const userRepo = { findOne: jest.fn() };
  const skillRepo = { findOneBy: jest.fn() };
  const sessionRepo = {
    findOne: jest.fn(),
    findOneBy: jest.fn(),
    find: jest.fn(),
    create: jest.fn((session: SessionFixture) => session),
    save: jest.fn((session: SessionFixture) => Promise.resolve(session)),
  };
  const plantRepo = {
    findOneBy: jest.fn(),
    create: jest.fn((plant: PlantFixture) => plant),
    save: jest.fn((plant: PlantFixture) => Promise.resolve(plant)),
    increment: jest.fn(),
    findOne: jest.fn(),
  };
  const manager = {
    getRepository: (entity: unknown) => {
      if (entity === User) return userRepo;
      if (entity === Skill) return skillRepo;
      if (entity === FocusSession) return sessionRepo;
      if (entity === Plant) return plantRepo;
      throw new Error('Repositorio no configurado');
    },
  };
  const dataSource = {
    transaction: (callback: (m: EntityManager) => Promise<unknown>) =>
      callback(manager as EntityManager),
    getRepository: (entity: unknown) => manager.getRepository(entity),
  };
  const service = new PomodoroService(dataSource as DataSource);
  const baseTime = new Date('2026-12-03T15:00:00.000Z');

  const makeSession = (
    overrides: Partial<SessionFixture> = {},
  ): SessionFixture => ({
    id: sessionId,
    userId,
    skillId,
    plantId,
    status: SessionStatus.RUNNING,
    plannedMinutes: 25,
    creditedMinutes: 0,
    focusedSeconds: 0,
    startedAt: new Date(baseTime),
    segmentStartedAt: new Date(baseTime),
    pausedAt: null,
    endsAt: new Date(baseTime.getTime() + 25 * 60_000),
    finishedAt: null,
    ...overrides,
  });

  beforeEach(() => {
    jest.useFakeTimers();
    jest.setSystemTime(baseTime);
    jest.clearAllMocks();
    sessionRepo.create.mockImplementation((session: SessionFixture) => session);
    sessionRepo.save.mockImplementation((session: SessionFixture) =>
      Promise.resolve(session),
    );
    plantRepo.create.mockImplementation((plant: PlantFixture) => plant);
    plantRepo.save.mockImplementation((plant: PlantFixture) =>
      Promise.resolve(plant),
    );
    userRepo.findOne.mockResolvedValue({ id: userId, isActive: true });
    skillRepo.findOneBy.mockResolvedValue({ id: skillId, archivedAt: null });
    sessionRepo.findOne.mockResolvedValue(null);
    sessionRepo.findOneBy.mockResolvedValue(null);
    sessionRepo.find.mockResolvedValue([]);
    plantRepo.findOneBy.mockResolvedValue({
      id: plantId,
      userId,
      species: 'basic',
      skillId,
      status: PlantStatus.ACTIVE,
      growthMinutes: 0,
      isSelected: true,
      plantSpecies: { targetMinutes: 120 },
    });
    plantRepo.findOne.mockResolvedValue({
      id: plantId,
      userId,
      skillId,
      species: 'sunflower',
      status: PlantStatus.ACTIVE,
      growthMinutes: 0,
      isSelected: true,
      plantSpecies: { targetMinutes: 120 },
    });
  });
  afterEach(() => jest.useRealTimers());

  it('inicia una sesión y almacena las marcas de tiempo de concentración', async () => {
    const session = await service.start(userId, {
      skillId,
      plannedMinutes: 25,
    });
    expect(session.status).toBe(SessionStatus.RUNNING);
    expect(session.focusedSeconds).toBe(0);
    expect(session.segmentStartedAt).toEqual(baseTime);
    expect(session.pausedAt).toBeNull();
    expect(session.creditedMinutes).toBe(0);
  });

  it('rechaza skills archivadas y usuarios inexistentes', async () => {
    skillRepo.findOneBy.mockResolvedValueOnce({
      id: skillId,
      archivedAt: new Date(),
    });
    await expect(service.start(userId, { skillId })).rejects.toBeInstanceOf(
      NotFoundException,
    );
    userRepo.findOne.mockResolvedValueOnce(null);
    await expect(service.start(userId, { skillId })).rejects.toBeInstanceOf(
      NotFoundException,
    );
  });

  it('rechaza iniciar con una sesión running o paused vigente', async () => {
    sessionRepo.findOne.mockResolvedValueOnce(makeSession());
    await expect(service.start(userId, { skillId })).rejects.toBeInstanceOf(
      ConflictException,
    );
    sessionRepo.findOne.mockResolvedValueOnce(
      makeSession({
        status: SessionStatus.PAUSED,
        focusedSeconds: 600,
        segmentStartedAt: null,
        pausedAt: new Date(baseTime.getTime() - 30_000),
      }),
    );
    await expect(service.start(userId, { skillId })).rejects.toBeInstanceOf(
      ConflictException,
    );
  });

  it('regulariza una sesión vencida al iniciar una nueva', async () => {
    const oldSession = makeSession({
      segmentStartedAt: new Date(baseTime.getTime() - 26 * 60_000),
      endsAt: new Date(baseTime.getTime() - 60_000),
    });
    sessionRepo.findOne.mockResolvedValueOnce(oldSession);
    const session = await service.start(userId, { skillId });
    expect(oldSession.status).toBe(SessionStatus.COMPLETED);
    expect(session.status).toBe(SessionStatus.RUNNING);
    expect(plantRepo.save).toHaveBeenCalledTimes(1);
  });

  it('rechaza iniciar sin una planta seleccionada para la skill', async () => {
    plantRepo.findOneBy.mockResolvedValueOnce(null);
    await expect(service.start(userId, { skillId })).rejects.toBeInstanceOf(
      ConflictException,
    );
    expect(plantRepo.save).not.toHaveBeenCalled();
  });

  it('rechaza iniciar cuando la planta activa es de otra skill', async () => {
    plantRepo.findOneBy.mockResolvedValueOnce({
      id: plantId,
      userId,
      species: 'basic',
      skillId: 'b2e56fee-3bf1-497d-977b-f7f8725fa7bb',
      status: PlantStatus.ACTIVE,
      growthMinutes: 0,
      isSelected: true,
    });
    await expect(service.start(userId, { skillId })).rejects.toBeInstanceOf(
      ConflictException,
    );
  });

  it('devuelve el tiempo restante mientras corre el cronómetro', async () => {
    const session = makeSession();
    sessionRepo.findOne.mockResolvedValue(session);
    jest.setSystemTime(new Date(baseTime.getTime() + 10 * 60_000));
    const result = await service.getActive(userId);
    expect(result?.remainingSeconds).toBe(900);
    expect(result?.pauseRemainingSeconds).toBeNull();
    expect(plantRepo.save).not.toHaveBeenCalled();
  });

  it('finaliza automáticamente al consultar tras cumplir el objetivo', async () => {
    const session = makeSession();
    sessionRepo.findOne.mockImplementation(() =>
      Promise.resolve(
        session.status === SessionStatus.RUNNING ? session : null,
      ),
    );
    jest.setSystemTime(new Date(baseTime.getTime() + 26 * 60_000));
    const result = await service.getActive(userId);
    expect(result).toHaveProperty(
      'lastSettledSession.status',
      SessionStatus.COMPLETED,
    );
    expect(session.creditedMinutes).toBe(25);
    await service.getActive(userId);
    expect(plantRepo.save).toHaveBeenCalledTimes(1);
  });

  it('pausa después de diez minutos y reanuda sin acreditar la pausa', async () => {
    const session = makeSession();
    sessionRepo.findOneBy.mockResolvedValue(session);
    jest.setSystemTime(new Date(baseTime.getTime() + 10 * 60_000));
    await service.pause(userId, sessionId);
    expect(session.status).toBe(SessionStatus.PAUSED);
    expect(session.focusedSeconds).toBe(600);
    jest.setSystemTime(new Date(baseTime.getTime() + 13 * 60_000));
    await service.resume(userId, sessionId);
    expect(session.status).toBe(SessionStatus.RUNNING);
    expect(session.endsAt).toEqual(new Date(baseTime.getTime() + 28 * 60_000));
    expect(plantRepo.save).not.toHaveBeenCalled();
  });

  it('regulariza una pausa vencida como parcial y evita acreditarla dos veces', async () => {
    const session = makeSession({
      status: SessionStatus.PAUSED,
      focusedSeconds: 720,
      segmentStartedAt: null,
      pausedAt: new Date(baseTime.getTime() - MAX_PAUSE_SECONDS * 1000 - 1_000),
    });
    sessionRepo.findOneBy.mockResolvedValue(session);
    const first = await service.resume(userId, sessionId);
    expect(first.status).toBe(SessionStatus.PARTIAL);
    expect(first.creditedMinutes).toBe(12);
    await service.resume(userId, sessionId);
    expect(plantRepo.save).toHaveBeenCalledTimes(1);
  });

  it('finaliza anticipadamente y suma solo minutos efectivos', async () => {
    const session = makeSession();
    sessionRepo.findOneBy.mockResolvedValue(session);
    jest.setSystemTime(new Date(baseTime.getTime() + 12 * 60_000));
    const result = await service.finishEarly(userId, sessionId);
    expect(result.session.status).toBe(SessionStatus.PARTIAL);
    expect(result.session.creditedMinutes).toBe(12);
    expect(result.recommendedBreakMinutes).toBe(5);
    expect(plantRepo.save).toHaveBeenCalledWith(
      expect.objectContaining({ growthMinutes: 12 }),
    );
  });

  it('rechaza finalizar anticipadamente con menos de un minuto', async () => {
    const session = makeSession();
    sessionRepo.findOneBy.mockResolvedValue(session);
    await expect(service.finishEarly(userId, sessionId)).rejects.toBeInstanceOf(
      BadRequestException,
    );
  });

  it('cancela sin acreditar tiempo y no permite cancelar una sesión inexistente', async () => {
    const session = makeSession();
    sessionRepo.findOneBy
      .mockResolvedValueOnce(session)
      .mockResolvedValueOnce(null);
    await service.cancel(userId, sessionId);
    expect(session.status).toBe(SessionStatus.CANCELLED);
    expect(session.creditedMinutes).toBe(0);
    expect(plantRepo.save).not.toHaveBeenCalled();
    await expect(service.cancel(userId, sessionId)).rejects.toBeInstanceOf(
      NotFoundException,
    );
  });

  it('regulariza la finalización en lugar de cancelar una sesión ya vencida', async () => {
    const session = makeSession();
    sessionRepo.findOneBy.mockResolvedValue(session);
    jest.setSystemTime(new Date(baseTime.getTime() + 26 * 60_000));
    const result = await service.cancel(userId, sessionId);
    expect(result.status).toBe(SessionStatus.COMPLETED);
    expect(plantRepo.save).toHaveBeenCalledTimes(1);
  });

  it('conserva complete() para compatibilidad sin duplicar los minutos', async () => {
    const session = makeSession();
    sessionRepo.findOneBy.mockResolvedValue(session);
    await expect(service.complete(userId, sessionId)).rejects.toBeInstanceOf(
      BadRequestException,
    );
    jest.setSystemTime(new Date(baseTime.getTime() + 26 * 60_000));
    await service.complete(userId, sessionId);
    await service.complete(userId, sessionId);
    expect(plantRepo.save).toHaveBeenCalledTimes(1);
  });
  it('limita el crecimiento al objetivo, sin recortar los minutos de la sesión', async () => {
    const plant = {
      id: plantId,
      userId,
      skillId,
      species: 'sunflower',
      status: PlantStatus.ACTIVE,
      isSelected: true,
      growthMinutes: 118,
      plantSpecies: { targetMinutes: 120 },
    };
    plantRepo.findOne.mockResolvedValue(plant);
    const session = makeSession({ plannedMinutes: 25 });
    sessionRepo.findOneBy.mockResolvedValue(session);
    jest.setSystemTime(new Date(baseTime.getTime() + 25 * 60_000));
    const result = await service.complete(userId, sessionId);
    expect(result.creditedMinutes).toBe(25);
    expect(plant.growthMinutes).toBe(120);
    expect(plant.status).toBe(PlantStatus.COMPLETED);
    expect(plantRepo.save).toHaveBeenCalledTimes(1);
  });

  it('permite seguir acumulando tiempo en una skill de planta madura seleccionada', async () => {
    plantRepo.findOneBy.mockResolvedValue({
      id: plantId,
      userId,
      skillId,
      species: 'sunflower',
      status: PlantStatus.COMPLETED,
      isSelected: true,
      growthMinutes: 120,
    });
    const planted = {
      id: plantId,
      userId,
      skillId,
      species: 'sunflower',
      status: PlantStatus.COMPLETED,
      isSelected: true,
      growthMinutes: 120,
      plantSpecies: { targetMinutes: 120 },
    };
    plantRepo.findOne.mockResolvedValue(planted);
    const newSession = await service.start(userId, {
      skillId,
      plannedMinutes: 5,
    });
    expect(newSession.status).toBe(SessionStatus.RUNNING);
    const running = makeSession({ plannedMinutes: 5 });
    sessionRepo.findOneBy.mockResolvedValue(running);
    jest.setSystemTime(new Date(baseTime.getTime() + 5 * 60_000));
    const final = await service.complete(userId, sessionId);
    expect(final.creditedMinutes).toBe(5);
    expect(planted.growthMinutes).toBe(120);
    expect(planted.status).toBe(PlantStatus.COMPLETED);
  });

  it('revierte el cierre si desaparece la planta asociada a la skill', async () => {
    plantRepo.findOne.mockResolvedValue(null);
    const running = makeSession();
    sessionRepo.findOneBy.mockResolvedValue(running);
    jest.setSystemTime(new Date(baseTime.getTime() + 25 * 60_000));
    await expect(service.complete(userId, sessionId)).rejects.toBeInstanceOf(
      ConflictException,
    );
  });
});
