// Keep the development guard outside these controller unit tests.
// Guard authorization is covered in its dedicated spec.
jest.mock('@modules/skills/guards/development-only.guard', () => ({
  DevelopmentOnlyGuard: class DevelopmentOnlyGuard {},
}));

import { PomodoroController } from './pomodoro.controller';
import { PomodoroService } from '@modules/pomodoro/service/pomodoro.service';
import { SessionStatus } from '@database/enum/sesion-status';

describe('PomodoroController', () => {
  const userId = 'user-1';
  const sessionId = 'session-1';
  const service = {
    start: jest.fn(),
    getActive: jest.fn(),
    history: jest.fn(),
    cancel: jest.fn(),
    pause: jest.fn(),
    resume: jest.fn(),
    finishEarly: jest.fn(),
  };
  const controller = new PomodoroController(
    service as unknown as PomodoroService,
  );
  beforeEach(() => jest.resetAllMocks());
  it('inicia Pomodoro', async () => {
    const dto = { skillId: 'skill-1', plannedMinutes: 5 };
    const session = { id: sessionId };
    service.start.mockResolvedValue(session);
    await expect(controller.start(userId, dto)).resolves.toEqual({
      message: 'Pomodoro iniciado',
      data: session,
    });
    expect(service.start).toHaveBeenCalledWith(userId, dto);
  });
  it('muestra idle cuando no existe sesión', async () => {
    service.getActive.mockResolvedValue(null);
    const result = await controller.active(userId);
    expect(result.data).toMatchObject({
      state: 'idle',
      session: null,
      remainingSeconds: 0,
    });
    expect(result.message).toContain('No hay');
  });
  it.each([
    [SessionStatus.RUNNING, 'Pomodoro en ejecución'],
    [SessionStatus.PAUSED, 'Pomodoro pausado'],
  ])('presenta estado %s', async (status, message) => {
    service.getActive.mockResolvedValue({
      session: { status },
      remainingSeconds: 30,
      pauseRemainingSeconds: null,
    });
    const result = await controller.active(userId);
    expect(result.message).toBe(message);
    expect(result.data.state).toBe(status);
  });
  it.each([
    [SessionStatus.COMPLETED, 'Pomodoro completado. Es momento de descansar.'],
    [SessionStatus.PARTIAL, 'Sesión finalizada parcialmente.'],
    [SessionStatus.CANCELLED, 'La sesión ha finalizado sin acreditar minutos.'],
  ])('informa cierre %s', async (status, message) => {
    service.getActive.mockResolvedValue({
      session: null,
      lastSettledSession: { status },
      remainingSeconds: 0,
    });
    const result = await controller.active(userId);
    expect(result.message).toBe(message);
    expect(result.data.state).toBe(status);
  });
  it('consulta historial', async () => {
    service.history.mockResolvedValue([{ id: sessionId }]);
    await expect(controller.history(userId)).resolves.toEqual({
      message: 'Historial de sesiones',
      data: [{ id: sessionId }],
    });
  });
  it.each([
    ['cancel', 'Pomodoro cancelado'],
    ['pause', 'Pomodoro pausado'],
    ['resume', 'Pomodoro reanudado'],
    ['finish', 'Sesión finalizada'],
  ] as const)('resuelve la operación %s', async (method, message) => {
    const session = { id: sessionId };
    const apiMethod = method === 'finish' ? 'finishEarly' : method;
    service[apiMethod].mockResolvedValue(session);
    const result = await controller[method](userId, sessionId);
    expect(result).toEqual({ message, data: session });
    expect(service[apiMethod]).toHaveBeenCalledWith(userId, sessionId);
  });
  it('propaga error de inicio', async () => {
    service.start.mockRejectedValue(new Error('sin planta'));
    await expect(
      controller.start(userId, { skillId: 'skill-1' }),
    ).rejects.toThrow('sin planta');
  });
});
