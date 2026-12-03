import {
  BadRequestException,
  ConflictException,
  NotFoundException,
} from '@nestjs/common';
import { EntityManager } from 'typeorm';
import { SkillsService } from './skills.service';

describe('SkillsService', () => {
  const userId = '8b95718e-5c93-4326-a9cc-8852995fd61d';
  type SkillFixture = {
    id?: string;
    userId: string;
    name: string;
    description?: string | null;
    archivedAt?: Date | null;
  };
  const query = {
    where: jest.fn().mockReturnThis(),
    andWhere: jest.fn().mockReturnThis(),
    getCount: jest.fn(),
    getExists: jest.fn(),
  };
  const repo = {
    createQueryBuilder: jest.fn(() => query),
    create: jest.fn((skill: SkillFixture) => skill),
    save: jest.fn((skill: SkillFixture) => Promise.resolve(skill)),
    findOneBy: jest.fn(),
  };
  const userRepo = { findOne: jest.fn() };
  const manager = {
    getRepository: jest.fn((model: { name: string }) =>
      model.name === 'User' ? userRepo : repo,
    ),
  };
  const source = {
    transaction: jest.fn(
      (callback: (manager: EntityManager) => Promise<unknown>) =>
        callback(manager as EntityManager),
    ),
    getRepository: jest.fn(() => repo),
  };
  const service = new SkillsService(source as never);

  beforeEach(() => {
    jest.clearAllMocks();
    userRepo.findOne.mockResolvedValue({ id: userId });
    query.getCount.mockResolvedValue(0);
    query.getExists.mockResolvedValue(false);
  });

  it('crea una skill con nombre normalizado', async () => {
    const skill = await service.create(userId, { name: '  Leer   libros  ' });
    expect(skill.name).toBe('Leer libros');
    expect(skill.userId).toBe(userId);
  });

  it('rechaza una skill cuyo nombre son espacios', async () => {
    await expect(service.create(userId, { name: '  ' })).rejects.toBeInstanceOf(
      BadRequestException,
    );
  });

  it('rechaza la skill número 11', async () => {
    query.getCount.mockResolvedValue(10);
    await expect(
      service.create(userId, { name: 'Meditación' }),
    ).rejects.toBeInstanceOf(ConflictException);
  });

  it('rechaza nombres repetidos', async () => {
    query.getExists.mockResolvedValue(true);
    await expect(
      service.create(userId, { name: 'Leer' }),
    ).rejects.toBeInstanceOf(ConflictException);
  });

  it('rechaza operaciones para un usuario inexistente', async () => {
    userRepo.findOne.mockResolvedValue(null);
    await expect(
      service.create(userId, { name: 'Leer' }),
    ).rejects.toBeInstanceOf(NotFoundException);
  });

  it('archiva sin eliminar la skill', async () => {
    repo.findOneBy.mockResolvedValue({
      id: 'skill-1',
      userId,
      archivedAt: null,
    });
    const skill = await service.archive(userId, 'skill-1');
    expect(skill.archivedAt).toBeInstanceOf(Date);
    expect(repo.save).toHaveBeenCalled();
  });
});
