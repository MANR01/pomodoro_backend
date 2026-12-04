import {
  BadRequestException,
  ConflictException,
  NotFoundException,
} from '@nestjs/common';
import { SkillsService } from './skills.service';
import { EntityManager } from 'typeorm';

describe('SkillsService - casos de edición y consulta', () => {
  const userId = 'user-1',
    skillId = 'skill-1';
  const qb = {
    where: jest.fn().mockReturnThis(),
    andWhere: jest.fn().mockReturnThis(),
    orderBy: jest.fn().mockReturnThis(),
    getMany: jest.fn(),
    getExists: jest.fn(),
  };
  const repo = {
    findOneBy: jest.fn(),
    save: jest.fn(),
    createQueryBuilder: jest.fn(() => qb),
  };
  const userRepo = { findOne: jest.fn() };
  const manager = {
    getRepository: jest.fn((entity: { name: string }) =>
      entity.name === 'User' ? userRepo : repo,
    ),
  };
  const source = {
    transaction: (fn: (m: EntityManager) => Promise<unknown>) =>
      fn(manager as unknown as EntityManager),
    getRepository: () => repo,
  };
  const service = new SkillsService(source as never);
  beforeEach(() => {
    jest.clearAllMocks();
    userRepo.findOne.mockResolvedValue({ id: userId });
    repo.save.mockImplementation((s: unknown) => Promise.resolve(s));
    qb.getExists.mockResolvedValue(false);
  });
  it('lista solo no archivadas por defecto', async () => {
    qb.getMany.mockResolvedValue([]);
    expect(await service.findAll(userId)).toEqual([]);
    expect(qb.andWhere).toHaveBeenCalledWith('skill.archived_at IS NULL');
  });
  it('permite incluir archivadas', async () => {
    qb.getMany.mockResolvedValue([]);
    await service.findAll(userId, true);
    expect(qb.andWhere).not.toHaveBeenCalled();
  });
  it('consulta skill existente', async () => {
    const skill = { id: skillId };
    repo.findOneBy.mockResolvedValue(skill);
    await expect(service.findOne(userId, skillId)).resolves.toBe(skill);
  });
  it('rechaza skill inexistente', async () => {
    repo.findOneBy.mockResolvedValue(null);
    await expect(service.findOne(userId, skillId)).rejects.toBeInstanceOf(
      NotFoundException,
    );
  });
  it('actualiza nombre normalizado y descripción', async () => {
    const skill = {
      id: skillId,
      userId,
      name: 'Antes',
      description: 'Anterior',
      archivedAt: null,
    };
    repo.findOneBy.mockResolvedValue(skill);
    const result = await service.update(userId, skillId, {
      name: '  Leer  libros ',
      description: ' Nuevo ',
    });
    expect(result).toMatchObject({ name: 'Leer libros', description: 'Nuevo' });
    expect(qb.andWhere).toHaveBeenCalledWith('skill.id <> :excludeId', {
      excludeId: skillId,
    });
  });
  it('permite limpiar descripción sin cambiar nombre', async () => {
    const skill = {
      id: skillId,
      userId,
      name: 'Lectura',
      description: 'Anterior',
      archivedAt: null,
    };
    repo.findOneBy.mockResolvedValue(skill);
    const result = await service.update(userId, skillId, { description: ' ' });
    expect(result.description).toBeNull();
    expect(qb.getExists).not.toHaveBeenCalled();
  });
  it('rechaza edición inexistente', async () => {
    repo.findOneBy.mockResolvedValue(null);
    await expect(
      service.update(userId, skillId, { name: 'Otra' }),
    ).rejects.toBeInstanceOf(NotFoundException);
  });
  it('rechaza editar archivadas', async () => {
    repo.findOneBy.mockResolvedValue({ id: skillId, archivedAt: new Date() });
    await expect(
      service.update(userId, skillId, { name: 'Otra' }),
    ).rejects.toBeInstanceOf(ConflictException);
  });
  it('rechaza nombre vacío al editar', async () => {
    repo.findOneBy.mockResolvedValue({ id: skillId, archivedAt: null });
    await expect(
      service.update(userId, skillId, { name: '   ' }),
    ).rejects.toBeInstanceOf(BadRequestException);
  });
  it('rechaza nombre repetido al editar', async () => {
    repo.findOneBy.mockResolvedValue({ id: skillId, archivedAt: null });
    qb.getExists.mockResolvedValue(true);
    await expect(
      service.update(userId, skillId, { name: 'Leer' }),
    ).rejects.toBeInstanceOf(ConflictException);
  });
  it('rechaza archivar skill inexistente', async () => {
    repo.findOneBy.mockResolvedValue(null);
    await expect(service.archive(userId, skillId)).rejects.toBeInstanceOf(
      NotFoundException,
    );
  });
  it('no modifica una skill ya archivada', async () => {
    const skill = { id: skillId, archivedAt: new Date() };
    repo.findOneBy.mockResolvedValue(skill);
    expect(await service.archive(userId, skillId)).toBe(skill);
    expect(repo.save).not.toHaveBeenCalled();
  });
});
