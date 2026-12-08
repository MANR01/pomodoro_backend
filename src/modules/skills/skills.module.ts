import { AuthModule } from '@modules/auth/auth.module';

import { SkillsController } from '@modules/skills/controller/skills.controller';

import { Module } from '@nestjs/common';

import { SkillsService } from '@modules/skills/service/skills.service';

@Module({
  imports: [AuthModule],
  controllers: [SkillsController],
  providers: [SkillsService],
})
export class SkillsModule {}
