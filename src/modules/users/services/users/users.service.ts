import {
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';

import { DataSource } from 'typeorm';

import { hash } from 'bcryptjs';

import { User } from '../../../../database/entities/user.entity';

import {
  CreateUserDto,
  UpdateUserDto,
  UserResponseDto,
} from '../../dto/user.dto';

@Injectable()
export class UsersService {
  constructor(private readonly dataSource: DataSource) {}

  private repo() {
    return this.dataSource.getRepository(User);
  }

  private publicUser(user: User): UserResponseDto {
    return {
      id: user.id,
      name: user.name,
      email: user.email,
      isActive: user.isActive,
      createdAt: user.createdAt,
      updatedAt: user.updatedAt,
    };
  }

  async findAll(): Promise<UserResponseDto[]> {
    return (
      await this.repo().find({
        order: { createdAt: 'DESC' },
      })
    ).map((u) => this.publicUser(u));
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
    const repo = this.repo();
    const user = await repo.findOneBy({ id });
    if (!user) throw new NotFoundException('Usuario no encontrado');
    if (dto.name !== undefined) user.name = dto.name.trim();
    if (dto.email !== undefined) user.email = dto.email.trim().toLowerCase();
    if (dto.password !== undefined)
      user.passwordHash = await hash(dto.password, 12);
    try {
      return this.publicUser(await repo.save(user));
    } catch (error) {
      if (this.isDuplicate(error))
        throw new ConflictException('Email ya registrado');
      throw error;
    }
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
