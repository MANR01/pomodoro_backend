import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { OnboardingStatus } from '@database/enum/onboarding-status';
import { ResolveOnboardingDto } from './onboarding.dto';

describe('ResolveOnboardingDto', () => {
  const expectedUserId = '84a762bc-36de-42d3-bb12-167262d8e319';

  it.each([OnboardingStatus.Completed, OnboardingStatus.Skipped])(
    'acepta %s de una cuenta válida',
    async (status) => {
      const dto = plainToInstance(ResolveOnboardingDto, {
        status,
        expectedUserId,
      });
      await expect(validate(dto)).resolves.toEqual([]);
    },
  );

  it.each(['pending', 'otro', null, undefined])(
    'rechaza el estado %s',
    async (status) => {
      const dto = plainToInstance(ResolveOnboardingDto, {
        status,
        expectedUserId,
      });
      expect(
        (await validate(dto)).some((error) => error.property === 'status'),
      ).toBe(true);
    },
  );

  it('rechaza un identificador inválido o campos adicionales', async () => {
    const dto = plainToInstance(ResolveOnboardingDto, {
      status: 'completed',
      expectedUserId: 'bad-id',
      userId: expectedUserId,
    });
    const errors = await validate(dto, {
      whitelist: true,
      forbidNonWhitelisted: true,
    });
    expect(errors.map((error) => error.property)).toEqual(
      expect.arrayContaining(['expectedUserId', 'userId']),
    );
  });
});
