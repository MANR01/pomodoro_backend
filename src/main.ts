import { NestFactory } from '@nestjs/core';
import { ConfigService } from '@nestjs/config';
import { ValidationPipe } from '@nestjs/common';
import { Express, Request, Response, NextFunction } from 'express';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';

import { AppModule } from './app.module';
import { browserCsrfMiddleware } from '@app/modules/auth/utils/csrf/browser-csrf';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  const configService = app.get(ConfigService);

  const environment = configService.get<string>('NODE_ENV') ?? 'development';

  const port = Number(configService.get<string>('PORT') ?? 3000);

  app.setGlobalPrefix('api');

  const trustProxy = Number(
    configService.get<string>('TRUST_PROXY_HOPS') ?? '0',
  );
  if (Number.isInteger(trustProxy) && trustProxy > 0 && trustProxy <= 5) {
    (app.getHttpAdapter().getInstance() as Express).set(
      'trust proxy',
      trustProxy,
    );
  }

  const allowedOrigins = (configService.get<string>('CORS_ORIGINS') ?? '')
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean);
  if (environment === 'production' && !allowedOrigins.length) {
    throw new Error('CORS_ORIGINS es obligatorio en producción');
  }
  app.enableCors({
    origin: allowedOrigins.length ? allowedOrigins : false,
    methods: ['GET', 'POST', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization', 'X-CSRF-Token'],
    credentials: configService.get<string>('AUTH_COOKIE_ENABLED') === 'true',
  });

  if (configService.get<string>('AUTH_COOKIE_ENABLED') === 'true') {
    app.use(
      browserCsrfMiddleware(
        allowedOrigins,
        configService.get<string>('JWT_ACCESS_SECRET') ?? '',
      ),
    );
  }

  if (environment === 'production') {
    app.use((req: Request, res: Response, next: NextFunction) => {
      if (!req.secure) {
        res.status(403).json({ statusCode: 403, message: 'HTTPS requerido' });
        return;
      }
      next();
    });
  }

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

  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    }),
  );

  await app.listen(port);
}

void bootstrap();
