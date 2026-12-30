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
        'API REST para autenticación, usuarios, administración, skills, ' +
          'sesiones Pomodoro, jardín y estadísticas. Soporta Authorization: ' +
          'Bearer <accessToken> y, con AUTH_COOKIE_ENABLED=true, cookies ' +
          'HttpOnly jp_access/jp_refresh. Las solicitudes mutativas con cookies ' +
          'requieren X-CSRF-Token; login/register quedan exentos.',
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
      .addCookieAuth(
        'jp_access',
        {
          type: 'apiKey',
          in: 'cookie',
          name: 'jp_access',
          description:
            'Cookie HttpOnly de access token usada cuando AUTH_COOKIE_ENABLED=true.',
        },
        'browser-cookie',
      )
      .addApiKey(
        {
          type: 'apiKey',
          in: 'header',
          name: 'X-CSRF-Token',
          description:
            'Token doble-submit leído de la cookie jp_csrf para mutaciones con cookies.',
        },
        'csrf-token',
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
