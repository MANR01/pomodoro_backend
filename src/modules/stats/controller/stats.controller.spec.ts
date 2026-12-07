import { NotFoundException } from '@nestjs/common';

jest.mock('@modules/skills/guards/development-only.guard', () => ({
  DevelopmentOnlyGuard: class {},
}));

import { StatsService } from '@modules/stats/service/stats.service';

import { StatsController } from './stats.controller';

describe('StatsController', () => {
  const userId = '5e201dfc-634c-462d-9f1c-d1cc55f63393';

  const statsService = {
    getSummary: jest.fn(),
    getSkills: jest.fn(),
    getSkillDetail: jest.fn(),
    getDaily: jest.fn(),
  };

  const controller = new StatsController(
    statsService as unknown as StatsService,
  );

  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('debe estar definido', () => {
    expect(controller).toBeDefined();
  });

  it('devuelve el resumen del usuario', async () => {
    const summary = {
      totalFocusedMinutes: 50,
      completedSessions: 3,
      partialSessions: 1,
      cancelledSessions: 3,
      totalSessions: 7,
      activeSkills: 2,
    };

    statsService.getSummary.mockResolvedValue(summary);

    await expect(controller.summary(userId)).resolves.toEqual({
      message: 'Estadísticas generales consultadas',
      data: summary,
    });

    expect(statsService.getSummary).toHaveBeenCalledWith(userId);
  });

  it('propaga un error cuando el usuario no existe', async () => {
    statsService.getSummary.mockRejectedValue(
      new NotFoundException('Usuario no encontrado'),
    );

    await expect(controller.summary(userId)).rejects.toBeInstanceOf(
      NotFoundException,
    );
  });

  it('devuelve estadísticas agrupadas por skill', async () => {
    const result = [
      {
        skillId: 'skill-1',
        name: 'Lectura',
        totalFocusedMinutes: 50,
      },
    ];

    statsService.getSkills.mockResolvedValue(result);

    await expect(controller.skills(userId)).resolves.toEqual({
      message: 'Estadísticas por skill consultadas',
      data: result,
    });

    expect(statsService.getSkills).toHaveBeenCalledWith(userId);
  });

  it('cubre el fallback de metadata si no hay tipo de servicio en runtime', () => {
    const serviceModule = '@modules/stats/service/stats.service';
    try {
      jest.isolateModules(() => {
        jest.doMock(serviceModule, () => ({ StatsService: undefined }));
        const { StatsController: ControllerWithoutServiceMetadata } =
          jest.requireActual<typeof import('./stats.controller')>(
            './stats.controller',
          );

        expect(
          new ControllerWithoutServiceMetadata(statsService as never),
        ).toBeInstanceOf(ControllerWithoutServiceMetadata);
      });
    } finally {
      jest.dontMock(serviceModule);
    }
  });

  it('devuelve la actividad diaria', async () => {
    const daily = {
      from: '2026-12-01',
      to: '2026-12-07',
      timeZone: 'America/Mexico_City',
      totalFocusedMinutes: 50,
      days: [],
    };

    statsService.getDaily.mockResolvedValue(daily);

    await expect(
      controller.daily(userId, '2026-12-01', '2026-12-07'),
    ).resolves.toEqual({
      message: 'Actividad diaria consultada',
      data: daily,
    });

    expect(statsService.getDaily).toHaveBeenCalledWith(
      userId,
      '2026-12-01',
      '2026-12-07',
    );
  });
});
