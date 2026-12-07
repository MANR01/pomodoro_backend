import { Injectable, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';

import { DataSource } from 'typeorm';
import { compare } from 'bcryptjs';

import { User } from '@database/entities/user.entity';

import { LoginDto } from '@modules/auth/dto/login.dto';

@Injectable()
export class AuthService {
  constructor(
    private readonly dataSource: DataSource,
    private readonly jwtService: JwtService,
    private readonly config: ConfigService,
  ) {}

  async login(dto: LoginDto) {
    const email = dto.email.trim().toLowerCase();
    const user = await this.dataSource.getRepository(User).findOneBy({ email });
    const valid = user ? await compare(dto.password, user.passwordHash) : false;
    if (!user || !user.isActive || !valid) {
      throw new UnauthorizedException('Credenciales inválidas');
    }

    const accessToken = await this.jwtService.signAsync(
      { sub: user.id },
      {
        expiresIn: '15m',
        issuer: this.config.get<string>('JWT_ISSUER', 'pomodoro-api'),
        audience: this.config.get<string>('JWT_AUDIENCE', 'pomodoro-app'),
        algorithm: 'HS256',
      },
    );
    return { accessToken, tokenType: 'Bearer', expiresIn: 900 };
  }

  async me(userId: string) {
    const user = await this.dataSource
      .getRepository(User)
      .findOneBy({ id: userId });
    if (!user || !user.isActive) {
      throw new UnauthorizedException('Usuario no disponible');
    }
    return {
      id: user.id,
      name: user.name,
      email: user.email,
      isActive: user.isActive,
    };
  }
}
