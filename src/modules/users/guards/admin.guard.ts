import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
} from '@nestjs/common';
import { DataSource } from 'typeorm';
import { User } from '@database/entities/user.entity';
import { AuthUser } from '@modules/auth/interfaces/auth-user.interface';

@Injectable()
export class AdminGuard implements CanActivate {
  constructor(private readonly dataSource: DataSource) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<{ user?: AuthUser }>();
    if (!request.user?.id)
      throw new ForbiddenException('Acceso administrativo requerido');
    const user = await this.dataSource
      .getRepository(User)
      .findOneBy({ id: request.user.id });
    if (!user?.isActive || !user.isAdmin) {
      throw new ForbiddenException('Acceso administrativo requerido');
    }
    return true;
  }
}
