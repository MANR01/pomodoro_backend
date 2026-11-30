import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { PartialType } from '@nestjs/swagger';

import { IsOptional, IsString, Length, MaxLength } from 'class-validator';

export class CreateSkillDto {
  @ApiProperty({ example: 'Leer', maxLength: 80 })
  @IsString()
  @Length(1, 80)
  name!: string;

  @ApiPropertyOptional({
    example: 'Lectura personal',
    maxLength: 300,
    nullable: true,
  })
  @IsOptional()
  @IsString()
  @MaxLength(300)
  description?: string | null;
}

export class UpdateSkillDto extends PartialType(CreateSkillDto) {}
