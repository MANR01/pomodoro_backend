import { ApiProperty } from '@nestjs/swagger';
import { IsString, IsUUID, MaxLength } from 'class-validator';

export class CreatePlantDto {
  @ApiProperty({
    format: 'uuid',
    description: 'Skill propietaria de la planta',
  })
  @IsUUID()
  skillId!: string;

  @ApiProperty({
    example: 'sunflower',
    description: 'Código de especie del catálogo',
  })
  @IsString()
  @MaxLength(60)
  speciesCode!: string;
}
