import { ApiProperty } from '@nestjs/swagger';
import { IsIn, IsUUID } from 'class-validator';
import {
  OnboardingStatus,
  type OnboardingResolution,
} from '@database/enum/onboarding-status';

export class ResolveOnboardingDto {
  /** Precondición de cuenta, nunca se utiliza como selector de usuario. */
  @ApiProperty({
    format: 'uuid',
    description:
      'Precondición de cuenta; debe coincidir con el usuario autenticado y no se usa como selector.',
  })
  @IsUUID()
  expectedUserId!: string;

  @ApiProperty({
    enum: [OnboardingStatus.Completed, OnboardingStatus.Skipped],
    example: OnboardingStatus.Completed,
    description: 'Resolución terminal del recorrido.',
  })
  @IsIn([OnboardingStatus.Completed, OnboardingStatus.Skipped])
  status!: OnboardingResolution;
}

export class OnboardingResponseDto {
  @ApiProperty({ format: 'uuid' })
  userId!: string;

  @ApiProperty({
    enum: OnboardingStatus,
    description: 'Estado actual: pending, completed o skipped.',
  })
  status!: OnboardingStatus;
}
