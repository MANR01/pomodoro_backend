import { ConflictException } from '@nestjs/common';
import { OnboardingStatus } from '@database/enum/onboarding-status';
import { UserOnboardingService } from '@modules/users/services/onboarding/user-onboarding.service';
import { UserOnboardingController } from './user-onboarding.controller';

jest.mock('@app/modules/auth/guards/jwt-auth/jwt-auth.guard', () => ({
  JwtAuthGuard: class {},
}));

describe('UserOnboardingController', () => {
  const userId = 'account-1';
  const state = { userId, status: OnboardingStatus.Completed };
  const service = { get: jest.fn(), resolve: jest.fn() };
  const controller = new UserOnboardingController(
    service as unknown as UserOnboardingService,
  );

  beforeEach(() => {
    jest.clearAllMocks();
    service.get.mockResolvedValue(state);
    service.resolve.mockResolvedValue(state);
  });

  it('consulta el estado propio mediante el identificador autenticado', async () => {
    await expect(controller.get(userId)).resolves.toEqual({
      message: 'Estado del recorrido',
      data: state,
    });
    expect(service.get).toHaveBeenCalledWith(userId);
  });

  it('resuelve para el usuario autenticado', async () => {
    await expect(
      controller.resolve(userId, {
        expectedUserId: userId,
        status: OnboardingStatus.Completed,
      }),
    ).resolves.toEqual({
      message: 'Estado del recorrido actualizado',
      data: state,
    });
    expect(service.resolve).toHaveBeenCalledWith(
      userId,
      OnboardingStatus.Completed,
    );
  });

  it('no escribe si la cuenta de la interfaz y la cookie no coinciden', async () => {
    await expect(
      controller.resolve(userId, {
        expectedUserId: 'account-2',
        status: OnboardingStatus.Skipped,
      }),
    ).rejects.toBeInstanceOf(ConflictException);
    expect(service.resolve).not.toHaveBeenCalled();
  });
});
