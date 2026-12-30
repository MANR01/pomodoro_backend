import { NotFoundException } from '@nestjs/common';
import { DataSource } from 'typeorm';
import { User } from '@database/entities/user.entity';
import { OnboardingStatus } from '@database/enum/onboarding-status';
import { UserOnboardingService } from './user-onboarding.service';

describe('UserOnboardingService', () => {
  const userId = 'account-1';
  const repo = { findOne: jest.fn(), update: jest.fn() };
  const dataSource = { getRepository: jest.fn(() => repo) };
  const service = new UserOnboardingService(
    dataSource as unknown as DataSource,
  );

  beforeEach(() => {
    jest.clearAllMocks();
    repo.findOne.mockResolvedValue({
      id: userId,
      onboardingStatus: OnboardingStatus.Pending,
    });
    repo.update.mockResolvedValue({ affected: 1 });
  });

  it('lee únicamente el estado del usuario activo', async () => {
    await expect(service.get(userId)).resolves.toEqual({
      userId,
      status: OnboardingStatus.Pending,
    });
    expect(dataSource.getRepository).toHaveBeenCalledWith(User);
    expect(repo.findOne).toHaveBeenCalledWith({
      where: { id: userId, isActive: true },
      select: { id: true, onboardingStatus: true },
    });
  });

  it('rechaza un usuario inexistente o inactivo', async () => {
    repo.findOne.mockResolvedValue(null);
    await expect(service.get(userId)).rejects.toBeInstanceOf(NotFoundException);
  });

  it.each([OnboardingStatus.Completed, OnboardingStatus.Skipped] as const)(
    'resuelve atómicamente el pendiente como %s',
    async (status) => {
      repo.findOne.mockResolvedValue({ id: userId, onboardingStatus: status });
      await expect(service.resolve(userId, status)).resolves.toEqual({
        userId,
        status,
      });
      expect(repo.update).toHaveBeenCalledWith(
        {
          id: userId,
          isActive: true,
          onboardingStatus: OnboardingStatus.Pending,
        },
        { onboardingStatus: status },
      );
    },
  );

  it('conserva la primera resolución si llega otra petición', async () => {
    repo.update.mockResolvedValue({ affected: 0 });
    repo.findOne.mockResolvedValue({
      id: userId,
      onboardingStatus: OnboardingStatus.Skipped,
    });
    await expect(
      service.resolve(userId, OnboardingStatus.Completed),
    ).resolves.toEqual({
      userId,
      status: OnboardingStatus.Skipped,
    });
  });
});
