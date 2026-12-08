import { PomodoroService } from '@modules/pomodoro/service/pomodoro.service';
import { PomodoroController } from './pomodoro.controller';

jest.mock('@app/modules/auth/guards/jwt-auth/jwt-auth.guard', () => ({
  JwtAuthGuard: class {},
}));
jest.mock('@nestjs/config', () => ({ ConfigService: class {} }));

describe('PomodoroController', () => {
  const service = {
    pause: jest.fn(),
    history: jest.fn(),
    cancel: jest.fn(),
    start: jest.fn(),
    resume: jest.fn(),
    finishEarly: jest.fn(),
    getActive: jest.fn(),
  };
  const controller = new PomodoroController(
    service as unknown as PomodoroService,
  );
  beforeEach(() => jest.clearAllMocks());
  it('start delega al servicio', async () => {
    service.start.mockResolvedValue(null);
    await controller.start('id-1', { skillId: 'skill-1' });
    expect(service.start).toHaveBeenCalledWith('id-1', { skillId: 'skill-1' });
  });
  it('history delega al servicio', async () => {
    service.history.mockResolvedValue(null);
    await controller.history('id-1');
    expect(service.history).toHaveBeenCalledWith('id-1');
  });
  it('cancel delega al servicio', async () => {
    service.cancel.mockResolvedValue(null);
    await controller.cancel('id-1', 'session-1');
    expect(service.cancel).toHaveBeenCalledWith('id-1', 'session-1');
  });
  it('pause delega al servicio', async () => {
    service.pause.mockResolvedValue(null);
    await controller.pause('id-1', 'session-1');
    expect(service.pause).toHaveBeenCalledWith('id-1', 'session-1');
  });
  it('resume delega al servicio', async () => {
    service.resume.mockResolvedValue(null);
    await controller.resume('id-1', 'session-1');
    expect(service.resume).toHaveBeenCalledWith('id-1', 'session-1');
  });
  it('finish delega al servicio', async () => {
    service.finishEarly.mockResolvedValue(null);
    await controller.finish('id-1', 'session-1');
    expect(service.finishEarly).toHaveBeenCalledWith('id-1', 'session-1');
  });
  it('active sin sesión devuelve idle', async () => {
    service.getActive.mockResolvedValue(null);
    const response = await controller.active('id-1');
    expect(response.data.state).toBe('idle');
  });
  it('active pausado comunica el estado', async () => {
    service.getActive.mockResolvedValue({ session: { status: 'paused' } });
    const response = await controller.active('id-1');
    expect(response.message).toBe('Pomodoro pausado');
  });
  it('active completado recomienda descanso', async () => {
    service.getActive.mockResolvedValue({
      lastSettledSession: { status: 'completed' },
    });
    const response = await controller.active('id-1');
    expect(response.message).toContain('descansar');
  });
  it('active parcial devuelve estado partial', async () => {
    service.getActive.mockResolvedValue({
      lastSettledSession: { status: 'partial' },
    });
    const response = await controller.active('id-1');
    expect(response.message).toBe('Sesión finalizada parcialmente.');
  });
  it('active cancelado comunica que no acredita minutos', async () => {
    service.getActive.mockResolvedValue({
      lastSettledSession: { status: 'cancelled' },
    });
    const response = await controller.active('id-1');
    expect(response.message).toContain('sin acreditar minutos');
  });
  it('active en ejecución mantiene running', async () => {
    service.getActive.mockResolvedValue({ session: { status: 'running' } });
    const response = await controller.active('id-1');
    expect(response.message).toBe('Pomodoro en ejecución');
  });
});
