import { Test, TestingModule } from '@nestjs/testing';
import { HEADERS_METADATA } from '@nestjs/common/constants';
import { AppController } from './app.controller';
import { AppService } from './app.service';

describe('AppController', () => {
  let controller: AppController;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [AppController],
      providers: [AppService],
    }).compile();

    controller = module.get<AppController>(AppController);
  });

  it('devuelve la portada HTML de Jardín Pomodoro', () => {
    const result = controller.getPresentation();
    expect(result).toContain('<!doctype html>');
    expect(result).toContain('Jardín Pomodoro');
    expect(result).toContain('Pomodoro');
    expect(result).toContain('Estadísticas');
    expect(result).not.toContain('Hello World!');
  });

  it('define el tipo de respuesta HTML', () => {
    expect(
      Reflect.getMetadata(
        HEADERS_METADATA,
        Object.getOwnPropertyDescriptor(
          AppController.prototype,
          'getPresentation',
        )?.value as object,
      ),
    ).toEqual(
      expect.arrayContaining([
        { name: 'Content-Type', value: 'text/html; charset=utf-8' },
      ]),
    );
  });
});
