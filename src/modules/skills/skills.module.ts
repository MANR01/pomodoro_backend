import { AuthModule } from '@modules/auth/auth.module';
import { MySkillsController } from '@modules/skills/controller/my-skills.controller';
import { Module } from '@nestjs/common';

import { SkillsController } from '@modules/skills/controller/skills.controller';

import { SkillsService } from '@modules/skills/service/skills.service';

import { DevelopmentOnlyGuard } from '@modules/skills/guards/development-only.guard';

@Module({
  imports: [AuthModule],
  controllers: [SkillsController, MySkillsController],
  providers: [SkillsService, DevelopmentOnlyGuard],
})
export class SkillsModule {}
