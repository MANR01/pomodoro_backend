import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

import { IsInt, IsOptional, IsUUID, Max, Min } from 'class-validator';

export class StartPomodoroDto {
  @ApiProperty({
    description: 'UUID de la skill seleccionada',
    format: 'uuid',
  })
  @IsUUID()
  skillId!: string;

  @ApiPropertyOptional({
    description: 'Duración en minutos',
    default: 25,
    minimum: 1,
    maximum: 120,
  })
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(120)
  plannedMinutes?: number;
}
