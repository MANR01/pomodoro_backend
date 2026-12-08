import {
  Injectable,
  Logger,
  OnApplicationBootstrap,
  OnModuleDestroy,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

import { DataSource, LessThan } from 'typeorm';

import { AuthSession } from '@database/entities/auth-session.entity';

const SIX_HOURS = 6 * 60 * 60 * 1000;
const RETAIN_REVOKED_DAYS = 30;

@Injectable()
export class AuthCleanupService
  implements OnApplicationBootstrap, OnModuleDestroy
{
  private readonly logger = new Logger(AuthCleanupService.name);
  private timer?: NodeJS.Timeout;

  constructor(
    private readonly dataSource: DataSource,
    private readonly config: ConfigService,
  ) {}

  onApplicationBootstrap(): void {
    if (this.config.get<string>('AUTH_SESSION_CLEANUP_ENABLED') === 'false') {
      return;
    }
    void this.cleanSafely();
    this.timer = setInterval(() => void this.cleanSafely(), SIX_HOURS);
    this.timer.unref();
  }

  onModuleDestroy(): void {
    if (this.timer) clearInterval(this.timer);
  }

  async cleanup(): Promise<void> {
    const now = new Date();
    const revokedBefore = new Date(
      now.getTime() - RETAIN_REVOKED_DAYS * 24 * 60 * 60 * 1000,
    );
    const repo = this.dataSource.getRepository(AuthSession);
    await repo.delete({ expiresAt: LessThan(now) });
    await repo.delete({
      revokedAt: LessThan(revokedBefore),
    });
    await this.dataSource.query(
      `DELETE FROM public.auth_rate_limits
       WHERE window_started_at < now() - interval '2 days'`,
    );
  }

  private async cleanSafely(): Promise<void> {
    try {
      await this.cleanup();
    } catch (error) {
      this.logger.warn(`No se pudieron limpiar sesiones: ${String(error)}`);
    }
  }
}
