import { Module } from '@nestjs/common';

import { SkillsController } from './controller/skills.controller';

import { SkillsService } from './service/skills.service';

import { DevelopmentOnlyGuard } from './guards/development-only.guard';

@Module({
  controllers: [SkillsController],
  providers: [SkillsService, DevelopmentOnlyGuard],
})
export class SkillsModule {}
