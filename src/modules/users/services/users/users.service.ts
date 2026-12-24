import {
  ConflictException,
  ForbiddenException,
  UnauthorizedException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';

import { DataSource, IsNull, Repository } from 'typeorm';

import { compare, hash } from 'bcryptjs';

import { User } from '@database/entities/user.entity';
import { AuthSession } from '@database/entities/auth-session.entity';

import {
  CreateUserDto,
  UpdateUserDto,
  UserResponseDto,
} from '@modules/users/dto/user.dto';

@Injectable()
export class UsersService {
  constructor(private readonly dataSource: DataSource) {}

  private repo() {
    return this.dataSource.getRepository(User);
  }

  private publicUser(user: User, includeAdmin = false): UserResponseDto {
    return {
      id: user.id,
      name: user.name,
      email: user.email,
      isActive: user.isActive,
      ...(includeAdmin ? { isAdmin: user.isAdmin } : {}),
      createdAt: user.createdAt,
      updatedAt: user.updatedAt,
    };
  }

  async findAll(): Promise<UserResponseDto[]> {
    return (
      await this.repo().find({
        order: { createdAt: 'DESC' },
      })
    ).map((u) => this.publicUser(u, true));
  }

  async findOne(id: string): Promise<UserResponseDto> {
    const user = await this.repo().findOneBy({ id });
    if (!user) throw new NotFoundException('Usuario no encontrado');
    return this.publicUser(user);
  }

  async create(dto: CreateUserDto): Promise<UserResponseDto> {
    const email = dto.email.trim().toLowerCase();
    const repo = this.repo();
    if (await repo.existsBy({ email }))
      throw new ConflictException('Email ya registrado');
    const passwordHash = await hash(dto.password, 12);
    try {
      return this.publicUser(
        await repo.save(
          repo.create({ name: dto.name.trim(), email, passwordHash }),
        ),
      );
    } catch (error) {
      if (this.isDuplicate(error))
        throw new ConflictException('Email ya registrado');
      throw error;
    }
  }

  async update(id: string, dto: UpdateUserDto): Promise<UserResponseDto> {
    const saveChange = async (
      repo: Repository<User>,
      revokeSessions?: () => Promise<void>,
    ): Promise<UserResponseDto> => {
      const user = await repo.findOneBy({ id });
      if (!user) throw new NotFoundException('Usuario no encontrado');
      if (dto.name !== undefined) user.name = dto.name.trim();
      if (dto.email !== undefined) user.email = dto.email.trim().toLowerCase();
      if (dto.password !== undefined) {
        if (
          !dto.currentPassword ||
          !(await compare(dto.currentPassword, user.passwordHash))
        ) {
          throw new UnauthorizedException('Contraseña actual incorrecta');
        }
        user.passwordHash = await hash(dto.password, 12);
      }
      try {
        const saved = await repo.save(user);
        // Si cambió la contraseña, revocar todas las sesiones dentro
        // de la misma transacción que guardó la nueva contraseña.
        if (revokeSessions) await revokeSessions();
        return this.publicUser(saved);
      } catch (error) {
        if (this.isDuplicate(error)) {
          throw new ConflictException('Email ya registrado');
        }
        throw error;
      }
    };

    if (dto.password === undefined) return saveChange(this.repo());

    return this.dataSource.transaction(async (manager) =>
      saveChange(manager.getRepository(User), async () => {
        await manager
          .getRepository(AuthSession)
          .update(
            { userId: id, revokedAt: IsNull() },
            { revokedAt: new Date() },
          );
      }),
    );
  }

  async setActive(
    adminId: string,
    id: string,
    isActive: boolean,
  ): Promise<UserResponseDto> {
    return this.dataSource.transaction(async (manager) => {
      const repo = manager.getRepository(User);
      const target = await repo.findOneBy({ id });
      if (!target) throw new NotFoundException('Usuario no encontrado');
      if (target.isAdmin && !isActive) {
        throw new ForbiddenException(
          'No se permite desactivar administradores desde la API',
        );
      }
      if (adminId === id && !isActive) {
        throw new ForbiddenException('No puedes desactivar tu propia cuenta');
      }
      if (target.isActive === isActive) return this.publicUser(target);
      target.isActive = isActive;
      const saved = await repo.save(target);
      if (!isActive) {
        await manager
          .getRepository(AuthSession)
          .update(
            { userId: id, revokedAt: IsNull() },
            { revokedAt: new Date() },
          );
      }
      return this.publicUser(saved);
    });
  }

  async delete(id: string): Promise<void> {
    const repo = this.repo();
    const user = await repo.findOneBy({ id });
    if (!user) throw new NotFoundException('Usuario no encontrado');

    const bootstrapEmail =
      process.env.BOOTSTRAP_USER_EMAIL?.trim().toLowerCase();
    if (bootstrapEmail && user.email.trim().toLowerCase() === bootstrapEmail) {
      throw new ForbiddenException(
        'Sin autorización para eliminar este usuario',
      );
    }

    const result = await repo.delete(id);
    if (!result.affected) throw new NotFoundException('Usuario no encontrado');
  }

  private isDuplicate(error: unknown): boolean {
    return (
      typeof error === 'object' &&
      error !== null &&
      'code' in error &&
      error.code === '23505'
    );
  }
}
