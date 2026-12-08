import { StatsService } from '@modules/stats/service/stats.service';
import { StatsController } from './stats.controller';

jest.mock('@app/modules/auth/guards/jwt-auth/jwt-auth.guard', () => ({
  JwtAuthGuard: class {},
}));
jest.mock('@nestjs/config', () => ({ ConfigService: class {} }));

describe('StatsController', () => {
  const service = {
    getDaily: jest.fn(),
    getSkills: jest.fn(),
    getSummary: jest.fn(),
    getSkillDetail: jest.fn(),
  };
  const controller = new StatsController(service as unknown as StatsService);
  beforeEach(() => jest.clearAllMocks());
  it('summary delega al servicio', async () => {
    service.getSummary.mockResolvedValue(null);
    await controller.summary('id-1');
    expect(service.getSummary).toHaveBeenCalledWith('id-1');
  });
  it('skills delega al servicio', async () => {
    service.getSkills.mockResolvedValue(null);
    await controller.skills('id-1');
    expect(service.getSkills).toHaveBeenCalledWith('id-1');
  });
  it('skillDetail delega al servicio', async () => {
    service.getSkillDetail.mockResolvedValue(null);
    await controller.skillDetail('id-1', 'skill-1');
    expect(service.getSkillDetail).toHaveBeenCalledWith('id-1', 'skill-1');
  });
  it('daily delega al servicio', async () => {
    service.getDaily.mockResolvedValue(null);
    await controller.daily('id-1', '2026-12-01', '2026-12-07');
    expect(service.getDaily).toHaveBeenCalledWith(
      'id-1',
      '2026-12-01',
      '2026-12-07',
    );
  });

  it('cubre el fallback de metadata cuando falta el tipo de servicio', () => {
    const serviceModule = '@modules/stats/service/stats.service';
    try {
      jest.isolateModules(() => {
        jest.doMock(serviceModule, () => ({ StatsService: undefined }));
        const { StatsController: ControllerWithoutServiceMetadata } =
          jest.requireActual<typeof import('./stats.controller')>(
            './stats.controller',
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
