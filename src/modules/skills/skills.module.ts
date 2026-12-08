import { AuthModule } from '@modules/auth/auth.module';
import { MySkillsController } from '@modules/skills/controller/my-skills.controller';
import { Module } from '@nestjs/common';

import { SkillsService } from '@modules/skills/service/skills.service';

@Module({
  imports: [AuthModule],
  controllers: [MySkillsController],
  providers: [SkillsService],
})
export class SkillsModule {}
