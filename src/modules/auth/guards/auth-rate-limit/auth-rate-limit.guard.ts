import { createHash } from 'node:crypto';
import {
  CanActivate,
  ExecutionContext,
  Injectable,
  HttpException,
  HttpStatus,
} from '@nestjs/common';
import { DataSource } from 'typeorm';
import { Request } from 'express';

@Injectable()
export class AuthRateLimitGuard implements CanActivate {
  constructor(private readonly dataSource: DataSource) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<Request>();
    const register = request.path.endsWith('/register');
    const ip = request.ip ?? request.socket.remoteAddress ?? 'unknown';
    const body: unknown = request.body;
    const email =
      typeof body === 'object' &&
      body !== null &&
      'email' in body &&
      typeof body.email === 'string'
        ? body.email.trim().toLowerCase().slice(0, 254)
        : '';
    const keys: Array<{ value: string; max: number; seconds: number }> = [
      {
        value: `${register ? 'register' : 'login'}:ip:${ip}`,
        max: register ? 10 : 30,
        seconds: register ? 3600 : 900,
      },
    ];
    if (!register && email) {
      keys.push({ value: `login:email:${email}`, max: 5, seconds: 900 });
    }
    for (const key of keys) {
      const hashed = createHash('sha256').update(key.value).digest('hex');
      const rows = await this.dataSource.query<Array<{ attempts: number }>>(
        `INSERT INTO public.auth_rate_limits (key_hash, attempts, window_started_at)
         VALUES ($1, 1, now())
         ON CONFLICT (key_hash) DO UPDATE SET
           attempts = CASE
             WHEN auth_rate_limits.window_started_at <= now() - ($2::int * interval '1 second')
               THEN 1 ELSE auth_rate_limits.attempts + 1 END,
           window_started_at = CASE
             WHEN auth_rate_limits.window_started_at <= now() - ($2::int * interval '1 second')
               THEN now() ELSE auth_rate_limits.window_started_at END
         RETURNING attempts`,
        [hashed, key.seconds],
      );
      if (!rows[0] || Number(rows[0].attempts) > key.max) {
        throw new HttpException(
          'Demasiadas solicitudes. Intenta nuevamente más tarde',
          HttpStatus.TOO_MANY_REQUESTS,
        );
      }
    }
    return true;
  }
}
