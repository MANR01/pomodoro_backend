import { Injectable, NotFoundException } from '@nestjs/common';
import { DataSource } from 'typeorm';
import { User } from '@database/entities/user.entity';
import {
  OnboardingStatus,
  type OnboardingResolution,
} from '@database/enum/onboarding-status';
import type { OnboardingResponseDto } from '@modules/users/dto/onboarding.dto';

@Injectable()
export class UserOnboardingService {
  constructor(private readonly dataSource: DataSource) {}

  async get(userId: string): Promise<OnboardingResponseDto> {
    const user = await this.dataSource.getRepository(User).findOne({
      where: { id: userId, isActive: true },
      select: { id: true, onboardingStatus: true },
    });
    if (!user) throw new NotFoundException('Usuario no encontrado');
    return { userId: user.id, status: user.onboardingStatus };
  }

  async resolve(
    userId: string,
    status: OnboardingResolution,
  ): Promise<OnboardingResponseDto> {
    // UPDATE condicional y atómico: otro dispositivo puede resolver a la vez.
    // Si el estado ya es terminal, se devuelve ese estado, sin modificarlo.
    await this.dataSource.getRepository(User).update(
      {
        id: userId,
        isActive: true,
        onboardingStatus: OnboardingStatus.Pending,
      },
      { onboardingStatus: status },
    );
    return this.get(userId);
  }
}
