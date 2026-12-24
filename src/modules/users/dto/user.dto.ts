import { ApiProperty, PartialType } from '@nestjs/swagger';
import {
  IsBoolean,
  IsEmail,
  IsString,
  Length,
  ValidateIf,
} from 'class-validator';

export class CreateUserDto {
  @ApiProperty({ example: 'Usuario de prueba', maxLength: 120 })
  @IsString()
  @Length(1, 120)
  name!: string;

  @ApiProperty({ example: 'demo@example.com', maxLength: 254 })
  @IsEmail()
  @Length(3, 254)
  email!: string;

  @ApiProperty({ minLength: 12, maxLength: 72, format: 'password' })
  @IsString()
  @Length(12, 72)
  password!: string;
}

export class UpdateUserDto extends PartialType(CreateUserDto) {
  @ApiProperty({ required: false, writeOnly: true, minLength: 1 })
  @ValidateIf((dto: UpdateUserDto) => dto.password !== undefined)
  @IsString()
  @Length(1, 200)
  currentPassword?: string;
}

export class SetUserStatusDto {
  @ApiProperty({ example: false })
  @IsBoolean()
  isActive!: boolean;
}

export class UserResponseDto {
  id!: string;
  name!: string;
  email!: string;
  isActive!: boolean;
  /** Solo se incluye en la lista administrativa. */
  @ApiProperty({ required: false })
  isAdmin?: boolean;
  createdAt!: Date;
  updatedAt!: Date;
}
