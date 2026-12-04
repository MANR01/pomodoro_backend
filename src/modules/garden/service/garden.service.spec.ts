import { ConflictException, NotFoundException } from '@nestjs/common';
import { DataSource } from 'typeorm';
import { FocusSession } from '@database/entities/focus-session.entity';
import { Plant } from '@database/entities/plant.entity';
import { PlantSpecies } from '@database/entities/plant-species.entity';
import { Skill } from '@database/entities/skill.entity';
import { User } from '@database/entities/user.entity';
import { PlantStatus } from '@database/enum/plant.status';
import { GardenService } from './garden.service';

describe('GardenService', () => {
  const userId = 'fa96e6d0-7b22-4cda-a18f-5c65cb545b4c';
  const skillId = '9f0ab690-a4db-4f5c-a371-71b0d63fd691';
  const plantId = '5d96255c-a2da-429d-a1aa-8328d6f4fd30';
  const skill = { id: skillId, userId, name: 'Lectura', archivedAt: null };
  const species = {
    code: 'sunflower',
    name: 'Girasol',
    description: null,
    targetMinutes: 120,
    isActive: true,
    sortOrder: 1,
  };
  const userRepo = { findOne: jest.fn() };
  const skillRepo = { findOneBy: jest.fn() };
  const speciesRepo = { findOneBy: jest.fn(), find: jest.fn() };
  const plantRepo = {
    find: jest.fn(),
    findOne: jest.fn(),
    findOneBy: jest.fn(),
    create: jest.fn((value: unknown) => value),
    save: jest.fn((value: Record<string, unknown>) =>
      Promise.resolve({
        id: plantId,
        createdAt: new Date(),
        ...value,
      }),
    ),
  };
  const focusRepo = { findOne: jest.fn() };
  const manager = {
    getRepository: (entity: unknown) => {
      if (entity === User) return userRepo;
      if (entity === Skill) return skillRepo;
      if (entity === PlantSpecies) return speciesRepo;
      if (entity === Plant) return plantRepo;
      if (entity === FocusSession) return focusRepo;
      throw new Error('Unexpected repository');
    },
  };
  const dataSource = {
    transaction: async (
      callback: (value: typeof manager) => Promise<unknown>,
    ) => callback(manager),
    getRepository: (entity: unknown) => manager.getRepository(entity),
  };
  const service = new GardenService(dataSource as unknown as DataSource);
  const plant = (values: Record<string, unknown> = {}) => ({
    id: plantId,
    userId,
    skillId,
    species: 'sunflower',
    status: PlantStatus.ACTIVE,
    isSelected: true,
    growthMinutes: 60,
    skill,
    plantSpecies: species,
    createdAt: new Date(),
    ...values,
  });

  beforeEach(() => {
    jest.clearAllMocks();
    userRepo.findOne.mockResolvedValue({ id: userId, isActive: true });
    skillRepo.findOneBy.mockResolvedValue(skill);
    speciesRepo.findOneBy.mockResolvedValue(species);
    speciesRepo.find.mockResolvedValue([species]);
    plantRepo.find.mockResolvedValue([]);
    plantRepo.findOne.mockResolvedValue(null);
    plantRepo.findOneBy.mockResolvedValue(null);
    focusRepo.findOne.mockResolvedValue(null);
  });

  it('expone solo especies habilitadas ordenadas', async () => {
    expect(await service.species()).toEqual([species]);
    expect(speciesRepo.find).toHaveBeenCalledWith({
      where: { isActive: true },
      order: { sortOrder: 'ASC' },
    });
  });

  it('crea la primera planta activa asociada a una skill', async () => {
    const result = await service.create(userId, {
      skillId,
      speciesCode: 'sunflower',
    });
    expect(result.status).toBe(PlantStatus.ACTIVE);
    expect(result.skill.name).toBe('Lectura');
    expect(result.growth.progressPercent).toBe(0);
  });

  it('crea la segunda planta en espera', async () => {
    plantRepo.find.mockResolvedValue([
      plant({ skillId: 'another-skill', species: 'oak', isSelected: true }),
    ]);
    const result = await service.create(userId, {
      skillId,
      speciesCode: 'sunflower',
    });
    expect(result.status).toBe(PlantStatus.DORMANT);
  });

  it('impide duplicar una skill', async () => {
    plantRepo.find.mockResolvedValue([plant()]);
    await expect(
      service.create(userId, { skillId, speciesCode: 'orchid' }),
    ).rejects.toBeInstanceOf(ConflictException);
  });

  it('impide repetir especie', async () => {
    plantRepo.find.mockResolvedValue([plant({ skillId: 'another-skill' })]);
    await expect(
      service.create(userId, { skillId, speciesCode: 'sunflower' }),
    ).rejects.toBeInstanceOf(ConflictException);
  });

  it('rechaza especies no elegibles', async () => {
    speciesRepo.findOneBy.mockResolvedValue(null);
    await expect(
      service.create(userId, { skillId, speciesCode: 'basic' }),
    ).rejects.toBeInstanceOf(NotFoundException);
  });

  it('impide asignar planta a una skill archivada', async () => {
    skillRepo.findOneBy.mockResolvedValue({ ...skill, archivedAt: new Date() });
    await expect(
      service.create(userId, { skillId, speciesCode: 'sunflower' }),
    ).rejects.toBeInstanceOf(NotFoundException);
  });

  it('no activa otra planta mientras hay Pomodoro abierto', async () => {
    plantRepo.findOne.mockResolvedValue(plant({ status: PlantStatus.DORMANT }));
    focusRepo.findOne.mockResolvedValue({ status: 'paused' });
    await expect(service.activate(userId, plantId)).rejects.toBeInstanceOf(
      ConflictException,
    );
  });

  it('al activar otra planta, pone la actual en espera', async () => {
    const target = plant({ status: PlantStatus.DORMANT, isSelected: false });
    const current = plant({ id: 'other-id' });
    plantRepo.findOne.mockResolvedValue(target);
    plantRepo.findOneBy.mockResolvedValue(current);
    const result = await service.activate(userId, plantId);
    expect(current.status).toBe(PlantStatus.DORMANT);
    expect(current.isSelected).toBe(false);
    expect(target.isSelected).toBe(true);
    expect(target.status).toBe(PlantStatus.ACTIVE);
    expect(result.status).toBe(PlantStatus.ACTIVE);
    expect(plantRepo.save).toHaveBeenCalledTimes(2);
  });

  it('permite seleccionar plantas maduras sin reabrir su crecimiento', async () => {
    const mature = plant({ status: PlantStatus.COMPLETED, isSelected: false });
    plantRepo.findOne.mockResolvedValue(mature);
    const result = await service.activate(userId, plantId);
    expect(result.status).toBe(PlantStatus.COMPLETED);
    expect(result.isSelected).toBe(true);
  });

  it('devuelve el crecimiento calculado y sin superar el 100%', async () => {
    plantRepo.find.mockResolvedValue([plant({ growthMinutes: 200 })]);
    const [result] = await service.all(userId);
    expect(result.growth).toMatchObject({
      progressPercent: 100,
      minutes: 120,
      remainingMinutes: 0,
      stage: 'mature',
    });
  });

  it('rechaza usuarios inexistentes o inactivos', async () => {
    userRepo.findOne.mockResolvedValue(null);
    await expect(
      service.create(userId, { skillId, speciesCode: 'sunflower' }),
    ).rejects.toBeInstanceOf(NotFoundException);
    userRepo.findOne.mockResolvedValue({ id: userId, isActive: false });
    await expect(
      service.create(userId, { skillId, speciesCode: 'sunflower' }),
    ).rejects.toBeInstanceOf(ConflictException);
  });
  it('rechaza once plantas aun sin especies duplicadas', async () => {
    plantRepo.find.mockResolvedValue(
      Array.from({ length: 10 }, (_, i) =>
        plant({ skillId: `skill-${i}`, species: `species-${i}` }),
      ),
    );
    await expect(
      service.create(userId, { skillId, speciesCode: 'sunflower' }),
    ).rejects.toBeInstanceOf(ConflictException);
  });
  it('consulta planta seleccionada y devuelve null cuando no existe', async () => {
    plantRepo.findOne.mockResolvedValue(plant());
    expect((await service.active(userId))?.status).toBe(PlantStatus.ACTIVE);
    plantRepo.findOne.mockResolvedValue(null);
    expect(await service.active(userId)).toBeNull();
  });
  it('rechaza activar una planta ajena o inexistente', async () => {
    plantRepo.findOne.mockResolvedValue(null);
    await expect(service.activate(userId, plantId)).rejects.toBeInstanceOf(
      NotFoundException,
    );
  });
  it('rechaza activar planta de una skill archivada', async () => {
    plantRepo.findOne.mockResolvedValue(
      plant({
        status: PlantStatus.DORMANT,
        skill: { ...skill, archivedAt: new Date() },
      }),
    );
    await expect(service.activate(userId, plantId)).rejects.toBeInstanceOf(
      ConflictException,
    );
  });
  it('devuelve sin cambios la planta que ya está seleccionada', async () => {
    const selected = plant();
    plantRepo.findOne.mockResolvedValue(selected);
    expect((await service.activate(userId, plantId)).status).toBe(
      PlantStatus.ACTIVE,
    );
    expect(plantRepo.save).not.toHaveBeenCalled();
  });
  it.each([
    [0, 'seed', 0],
    [30, 'sprout', 25],
    [60, 'young', 50],
    [120, 'mature', 100],
  ])('calcula etapa para %i minutos', async (minutes, stage, percent) => {
    plantRepo.find.mockResolvedValue([plant({ growthMinutes: minutes })]);
    const [result] = await service.all(userId);
    expect(result.growth).toMatchObject({ stage, progressPercent: percent });
  });

  it('preserva estado completed al cambiar a otra planta', async () => {
    const target = plant({ status: PlantStatus.DORMANT, isSelected: false });
    const previous = plant({
      id: 'previous',
      status: PlantStatus.COMPLETED,
      isSelected: true,
    });
    plantRepo.findOne.mockResolvedValue(target);
    plantRepo.findOneBy.mockResolvedValue(previous);
    const result = await service.activate(userId, plantId);
    expect(previous.status).toBe(PlantStatus.COMPLETED);
    expect(previous.isSelected).toBe(false);
    expect(result.isSelected).toBe(true);
  });
});
