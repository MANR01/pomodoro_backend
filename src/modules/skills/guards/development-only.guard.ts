import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

/** Temporary testing interface. Remove once JWT authentication is implemented. */
@Injectable()
export class DevelopmentOnlyGuard implements CanActivate {
  constructor(private readonly config: ConfigService) {}

  canActivate(_context: ExecutionContext): boolean {
    if (this.config.get<string>('NODE_ENV') !== 'development') {
      throw new ForbiddenException('Development-only endpoint');
    }
    return true;
  }
}
