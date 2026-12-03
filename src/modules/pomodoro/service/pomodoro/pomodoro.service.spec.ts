import { BadRequestException, NotFoundException } from '@nestjs/common';
import { EntityManager } from 'typeorm';

import { FocusSession } from '../../../../database/entities/focus-session.entity';
import { Plant } from '../../../../database/entities/plant.entity';
import { Skill } from '../../../../database/entities/skill.entity';
import { User } from '../../../../database/entities/user.entity';
import { PlantStatus } from '../../../../database/enum/plant.status';
import { SessionStatus } from '../../../../database/enum/sesion-status';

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
  };

  const userRepo = { findOne: jest.fn() };
  const skillRepo = { findOneBy: jest.fn() };
  const sessionRepo = {
    findOneBy: jest.fn(),
    create: jest.fn((session: SessionFixture) => session),
    save: jest.fn((session: SessionFixture) => Promise.resolve(session)),
  };
  const plantRepo = {
    findOneBy: jest.fn(),
    create: jest.fn((plant: PlantFixture) => plant),
    save: jest.fn((plant: PlantFixture) => Promise.resolve(plant)),
    increment: jest.fn(),
  };

  const manager = {
    getRepository: (entity: unknown) => {
      if (entity === User) return userRepo;
      if (entity === Skill) return skillRepo;
      if (entity === FocusSession) return sessionRepo;
      if (entity === Plant) return plantRepo;
      throw new Error('Repositorio no configurado para la entidad');
    },
  };
  const dataSource = {
    transaction: (
      callback: (entityManager: EntityManager) => Promise<unknown>,
    ) => callback(manager as EntityManager),
    getRepository: (entity: unknown) => manager.getRepository(entity),
  };
  const service = new PomodoroService(dataSource as never);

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
    startedAt: new Date(Date.now() - 25 * 60_000),
    endsAt: new Date(Date.now() + 25 * 60_000),
    finishedAt: null,
    ...overrides,
  });

  beforeEach(() => {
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
    sessionRepo.findOneBy.mockResolvedValue(null);
    plantRepo.findOneBy.mockResolvedValue({
      id: plantId,
      userId,
      species: 'basic',
      status: PlantStatus.ACTIVE,
      growthMinutes: 0,
    });
  });

  it('inicia una sesión running con una skill válida', async () => {
    const session = await service.start(userId, { skillId });

    expect(session.status).toBe(SessionStatus.RUNNING);
    expect(session.userId).toBe(userId);
    expect(session.skillId).toBe(skillId);
    expect(session.creditedMinutes).toBe(0);
    expect(sessionRepo.save).toHaveBeenCalledTimes(1);
  });

  it('responde 404 al iniciar con una skill archivada', async () => {
    skillRepo.findOneBy.mockResolvedValue({
      id: skillId,
      archivedAt: new Date(),
    });

    const result = service.start(userId, { skillId });
    await expect(result).rejects.toBeInstanceOf(NotFoundException);
    await expect(result).rejects.toHaveProperty('status', 404);
  });

  it('responde 404 al iniciar con un usuario inexistente', async () => {
    userRepo.findOne.mockResolvedValue(null);

    await expect(service.start(userId, { skillId })).rejects.toHaveProperty(
      'status',
      404,
    );
  });

  it('responde 409 si el usuario ya tiene una sesión activa', async () => {
    sessionRepo.findOneBy.mockResolvedValue(makeSession());

    await expect(service.start(userId, { skillId })).rejects.toHaveProperty(
      'status',
      409,
    );
  });

  it('responde 400 al completar antes de que termine el tiempo', async () => {
    sessionRepo.findOneBy.mockResolvedValue(
      makeSession({ endsAt: new Date(Date.now() + 60_000) }),
    );

    await expect(service.complete(userId, sessionId)).rejects.toBeInstanceOf(
      BadRequestException,
    );
  });

  it('acredita los minutos planeados al completar después del tiempo', async () => {
    const session = makeSession({
      endsAt: new Date(Date.now() - 60_000),
      plannedMinutes: 30,
    });
    sessionRepo.findOneBy.mockResolvedValue(session);

    const result = await service.complete(userId, sessionId);

    expect(result.status).toBe(SessionStatus.COMPLETED);
    expect(result.creditedMinutes).toBe(30);
    expect(result.finishedAt).toBeInstanceOf(Date);
    expect(sessionRepo.save).toHaveBeenCalledWith(session);
    expect(plantRepo.increment).toHaveBeenCalledWith(
      { id: plantId, userId },
      'growthMinutes',
      30,
    );
  });

  it('no vuelve a acreditar crecimiento al completar dos veces', async () => {
    const session = makeSession({
      status: SessionStatus.COMPLETED,
      creditedMinutes: 25,
    });
    sessionRepo.findOneBy.mockResolvedValue(session);

    await expect(service.complete(userId, sessionId)).resolves.toBe(session);

    expect(sessionRepo.save).not.toHaveBeenCalled();
    expect(plantRepo.increment).not.toHaveBeenCalled();
  });

  it('cancela una sesión sin acreditar minutos', async () => {
    const session = makeSession();
    sessionRepo.findOneBy.mockResolvedValue(session);

    const result = await service.cancel(userId, sessionId);

    expect(result.status).toBe(SessionStatus.CANCELLED);
    expect(result.creditedMinutes).toBe(0);
    expect(result.finishedAt).toBeInstanceOf(Date);
    expect(sessionRepo.save).toHaveBeenCalledWith(session);
    expect(plantRepo.increment).not.toHaveBeenCalled();
  });

  it('responde 409 al cancelar una sesión completada', async () => {
    sessionRepo.findOneBy.mockResolvedValue(
      makeSession({ status: SessionStatus.COMPLETED }),
    );

    await expect(service.cancel(userId, sessionId)).rejects.toHaveProperty(
      'status',
      409,
    );
  });

  it('crea una planta activa si el usuario aún no tiene una', async () => {
    plantRepo.findOneBy.mockResolvedValue(null);
    plantRepo.save.mockImplementation((plant: PlantFixture) =>
      Promise.resolve({ ...plant, id: plantId }),
    );

    const session = await service.start(userId, { skillId });

    expect(plantRepo.create).toHaveBeenCalledWith({
      userId,
      species: 'basic',
      status: PlantStatus.ACTIVE,
      growthMinutes: 0,
    });
    expect(plantRepo.save).toHaveBeenCalledTimes(1);
    expect(session.plantId).toBe(plantId);
  });
});
