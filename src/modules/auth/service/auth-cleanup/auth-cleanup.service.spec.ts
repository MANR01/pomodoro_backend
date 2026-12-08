jest.mock('@nestjs/config', () => ({ ConfigService: class {} }));
import { AuthCleanupService } from './auth-cleanup.service';

describe('AuthCleanupService', () => {
  const sessions = { delete: jest.fn() };
  const source = { getRepository: () => sessions, query: jest.fn() };
  const config = { get: jest.fn() };
  const service = new AuthCleanupService(source as never, config as never);
  beforeEach(() => {
    jest.clearAllMocks();
    sessions.delete.mockResolvedValue({ affected: 1 });
    source.query.mockResolvedValue([]);
  });
  it('limpia sesiones caducadas/revocadas y contadores antiguos', async () => {
    await service.cleanup();
    expect(sessions.delete).toHaveBeenCalledTimes(2);
    expect(source.query).toHaveBeenCalledWith(
      expect.stringContaining('auth_rate_limits'),
    );
  });
  it('puede deshabilitarse sin iniciar tarea', () => {
    config.get.mockReturnValue('false');
    service.onApplicationBootstrap();
    service.onModuleDestroy();
    expect(sessions.delete).not.toHaveBeenCalled();
  });
  it('crea y cierra temporizador de mantenimiento sin bloquear proceso', () => {
    config.get.mockReturnValue('true');
    service.onApplicationBootstrap();
    service.onModuleDestroy();
  });
});
