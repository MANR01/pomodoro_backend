import { Module } from '@nestjs/common';

import { SkillsController } from '@modules/skills/controller/skills.controller';

import { SkillsService } from '@modules/skills/service/skills.service';

import { DevelopmentOnlyGuard } from '@modules/skills/guards/development-only.guard';

@Module({
  controllers: [SkillsController],
  providers: [SkillsService, DevelopmentOnlyGuard],
})
export class SkillsModule {}
