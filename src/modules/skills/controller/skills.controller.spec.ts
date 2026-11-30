jest.mock('../guards/development-only.guard', () => ({
  DevelopmentOnlyGuard: class DevelopmentOnlyGuard {},
}));

import { SkillsController } from './skills.controller';

describe('SkillsController', () => {
  const userId = '8b95718e-5c93-4326-a9cc-8852995fd61d';

  it('resolves the created skill before returning it', async () => {
    const skill = { id: 'skill-1', name: 'Leer' };
    const skills = { create: jest.fn().mockResolvedValue(skill) };
    const controller = new SkillsController(skills as never);

    await expect(controller.create(userId, { name: 'Leer' })).resolves.toEqual({
      message: 'Skill creada',
      data: skill,
    });
  });

  it('resolves the skill list before returning it', async () => {
    const skillList = [{ id: 'skill-1', name: 'Leer' }];
    const skills = { findAll: jest.fn().mockResolvedValue(skillList) };
    const controller = new SkillsController(skills as never);

    await expect(controller.findAll(userId)).resolves.toEqual({
      message: 'Skills encontradas',
      data: skillList,
    });
  });
});
