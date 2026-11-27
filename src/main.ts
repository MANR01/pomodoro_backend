import { NestFactory } from '@nestjs/core';
import { ConfigService } from '@nestjs/config';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { AppModule } from './app.module';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  const configService = app.get(ConfigService);

  const environment = configService.get<string>('NODE_ENV') ?? 'development';

  const port = Number(configService.get<string>('PORT') ?? 3000);

  if (environment !== 'production') {
    const swaggerConfig = new DocumentBuilder()
      .setTitle('Pomodoro API')
      .setDescription(
        'API REST para la gestión de usuarios, skills, ' +
          'sesiones Pomodoro y crecimiento del jardín.',
      )
      .setVersion('1.0.0')
      .addBearerAuth(
        {
          type: 'http',
          scheme: 'bearer',
          bearerFormat: 'JWT',
        },
        'access-token',
      )
      .build();

    const document = SwaggerModule.createDocument(app, swaggerConfig);

    SwaggerModule.setup('api/docs', app, document, {
      swaggerOptions: {
        persistAuthorization: true,
      },
    });
  }

  await app.listen(port);
}

void bootstrap();
