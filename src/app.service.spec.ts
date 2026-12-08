import { AppService } from './app.service';

describe('AppService', () => {
  const service = new AppService();
  const previousEnv = process.env.NODE_ENV;

  afterEach(() => {
    if (previousEnv === undefined) delete process.env.NODE_ENV;
    else process.env.NODE_ENV = previousEnv;
  });

  it('incluye Swagger fuera de producción', () => {
    process.env.NODE_ENV = 'development';
    expect(service.getPresentation()).toContain('href="/api/docs"');
  });

  it('oculta Swagger en producción', () => {
    process.env.NODE_ENV = 'production';
    expect(service.getPresentation()).not.toContain('href="/api/docs"');
    expect(service.getPresentation()).toContain('href="#modulos"');
  });
});
