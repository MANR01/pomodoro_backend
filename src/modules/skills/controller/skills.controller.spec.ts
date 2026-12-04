jest.mock('@modules/skills/guards/development-only.guard', () => ({
  DevelopmentOnlyGuard: class DevelopmentOnlyGuard {},
}));

import { NotFoundException } from '@nestjs/common';
import { SkillsController } from './skills.controller';

describe('SkillsController', () => {
  const userId = '8b95718e-5c93-4326-a9cc-8852995fd61d';
  const skillId = 'cb7d4804-0b41-4cb0-9621-91b30c313a67';

  const service = {
    create: jest.fn(),
    findAll: jest.fn(),
    findOne: jest.fn(),
    update: jest.fn(),
    archive: jest.fn(),
  };
  const controller = new SkillsController(service as never);

  beforeEach(() => jest.clearAllMocks());

  it('crea una skill y devuelve el contrato HTTP esperado', async () => {
    const dto = { name: 'Leer' };
    const skill = { id: skillId, ...dto };
    service.create.mockResolvedValue(skill);

    await expect(controller.create(userId, dto)).resolves.toEqual({
      message: 'Skill creada',
      data: skill,
    });
    expect(service.create).toHaveBeenCalledWith(userId, dto);
  });

  it.each([undefined, false, true])(
    'lista skills con includeArchived=%s',
    async (includeArchived) => {
      const list = [{ id: skillId, name: 'Leer' }];
      service.findAll.mockResolvedValue(list);
      await expect(
        controller.findAll(userId, includeArchived),
      ).resolves.toEqual({
        message: 'Skills encontradas',
        data: list,
      });
      expect(service.findAll).toHaveBeenCalledWith(userId, includeArchived);
    },
  );

  it('consulta una skill por ID', async () => {
    const skill = { id: skillId, name: 'Leer' };
    service.findOne.mockResolvedValue(skill);
    await expect(controller.findOne(userId, skillId)).resolves.toEqual({
      message: 'Skill encontrada',
      data: skill,
    });
    expect(service.findOne).toHaveBeenCalledWith(userId, skillId);
  });

  it('actualiza una skill con el DTO proporcionado', async () => {
    const dto = { name: 'Lectura diaria' };
    const skill = { id: skillId, ...dto };
    service.update.mockResolvedValue(skill);
    await expect(controller.update(userId, skillId, dto)).resolves.toEqual({
      message: 'Skill actualizada',
      data: skill,
    });
    expect(service.update).toHaveBeenCalledWith(userId, skillId, dto);
  });

  it('archiva una skill conservando el registro', async () => {
    const skill = { id: skillId, archivedAt: new Date() };
    service.archive.mockResolvedValue(skill);
    await expect(controller.archive(userId, skillId)).resolves.toEqual({
      message: 'Skill archivada',
      data: skill,
    });
    expect(service.archive).toHaveBeenCalledWith(userId, skillId);
  });

  it('propaga errores del servicio', async () => {
    const error = new NotFoundException('Skill no encontrada');
    service.findOne.mockRejectedValue(error);
    await expect(controller.findOne(userId, skillId)).rejects.toBe(error);
  });

  it('cubre el fallback de metadata si no hay tipo de servicio en runtime', () => {
    const serviceModule = '@modules/skills/service/skills.service';
    try {
      jest.isolateModules(() => {
        jest.doMock(serviceModule, () => ({ SkillsService: undefined }));
        const { SkillsController: ControllerWithoutServiceMetadata } =
          jest.requireActual<typeof import('./skills.controller')>(
            './skills.controller',
          );

        expect(
          new ControllerWithoutServiceMetadata(service as never),
        ).toBeInstanceOf(ControllerWithoutServiceMetadata);
      });
    } finally {
      jest.dontMock(serviceModule);
    }
  });
});
