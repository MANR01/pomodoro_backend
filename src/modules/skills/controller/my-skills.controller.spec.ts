import { SkillsService } from '@modules/skills/service/skills.service';
import { MySkillsController } from './my-skills.controller';

jest.mock('@modules/auth/guards/jwt-auth.guard', () => ({
  JwtAuthGuard: class {},
}));
jest.mock('@nestjs/config', () => ({ ConfigService: class {} }));

describe('MySkillsController', () => {
  const service = {
    findOne: jest.fn(),
    create: jest.fn(),
    update: jest.fn(),
    findAll: jest.fn(),
    archive: jest.fn(),
  };
  const controller = new MySkillsController(
    service as unknown as SkillsService,
  );
  beforeEach(() => jest.clearAllMocks());
  it('create delega al servicio', async () => {
    service.create.mockResolvedValue(null);
    await controller.create('id-1', { name: 'Leer' });
    expect(service.create).toHaveBeenCalledWith('id-1', { name: 'Leer' });
  });
  it('findAll delega al servicio', async () => {
    service.findAll.mockResolvedValue(null);
    await controller.findAll('id-1', false);
    expect(service.findAll).toHaveBeenCalledWith('id-1', false);
  });
  it('findOne delega al servicio', async () => {
    service.findOne.mockResolvedValue(null);
    await controller.findOne('id-1', 'skill-1');
    expect(service.findOne).toHaveBeenCalledWith('id-1', 'skill-1');
  });
  it('update delega al servicio', async () => {
    service.update.mockResolvedValue(null);
    await controller.update('id-1', 'skill-1', { name: 'Leer 2' });
    expect(service.update).toHaveBeenCalledWith('id-1', 'skill-1', {
      name: 'Leer 2',
    });
  });
  it('archive delega al servicio', async () => {
    service.archive.mockResolvedValue(null);
    await controller.archive('id-1', 'skill-1');
    expect(service.archive).toHaveBeenCalledWith('id-1', 'skill-1');
  });

  it('cubre fallbacks de metadata cuando faltan tipos en runtime', () => {
    const mockedModules = [
      '@modules/skills/service/skills.service',
      '@modules/skills/dto/skill.dto',
    ];
    try {
      jest.isolateModules(() => {
        jest.doMock(mockedModules[0], () => ({ SkillsService: undefined }));
        jest.doMock(mockedModules[1], () => ({
          CreateSkillDto: undefined,
          UpdateSkillDto: undefined,
        }));
        const { MySkillsController: ControllerWithoutMetadataTypes } =
          jest.requireActual<typeof import('./my-skills.controller')>(
            './my-skills.controller',
          );

        expect(
          new ControllerWithoutMetadataTypes(service as never),
        ).toBeInstanceOf(ControllerWithoutMetadataTypes);
      });
    } finally {
      mockedModules.forEach((moduleName) => jest.dontMock(moduleName));
    }
  });
});
