import { Injectable, Logger, OnApplicationBootstrap } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

import { DataSource } from 'typeorm';

import { hash } from 'bcryptjs';

import { User } from '../../../../database/entities/user.entity';

@Injectable()
export class BootstrapUserService implements OnApplicationBootstrap {
  private readonly logger = new Logger(BootstrapUserService.name);

  constructor(
    private readonly config: ConfigService,
    private readonly dataSource: DataSource,
  ) {}

  async onApplicationBootstrap(): Promise<void> {
    if (this.config.get<string>('BOOTSTRAP_USER_ENABLED') !== 'true') return;
    if (this.config.get<string>('NODE_ENV') !== 'development') {
      throw new Error(
        'BOOTSTRAP_USER_ENABLED solo está permitido en desarrollo',
      );
    }
    const email = (this.config.get<string>('BOOTSTRAP_USER_EMAIL') ?? '')
      .trim()
      .toLowerCase();
    const name = (this.config.get<string>('BOOTSTRAP_USER_NAME') ?? '').trim();
    const password = this.config.get<string>('BOOTSTRAP_USER_PASSWORD') ?? '';
    if (
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ||
      !name ||
      name.length > 120 ||
      password.length < 12 ||
      password.length > 72
    ) {
      throw new Error(
        'Bootstrap inválido: email, nombre (1-120) y contraseña (12-72 caracteres) son obligatorios',
      );
    }
    const repo = this.dataSource.getRepository(User);
    const existing = await repo.findOneBy({ email });
    if (existing) {
      this.logger.log('El usuario bootstrap ya existe; no se modifica');
      return;
    }
    const passwordHash = await hash(password, 12);
    const inserted = await repo
      .createQueryBuilder()
      .insert()
      .into(User)
      .values({ email, name, passwordHash, isActive: true })
      .orIgnore()
      .execute();
    if (inserted.identifiers.length) {
      this.logger.log('Usuario bootstrap creado');
    } else {
      this.logger.log('El usuario bootstrap ya existe; no se modifica');
    }
  }
}
