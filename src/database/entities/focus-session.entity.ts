import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { User } from './user.entity';
import { Skill } from './skill.entity';
import { Plant } from './plant.entity';

import { SessionStatus } from '@database/enum/sesion-status';

@Entity('focus_sessions')
@Index('idx_focus_sessions_user_started', ['userId', 'startedAt'])
@Index('uq_focus_sessions_one_running_per_user', ['userId'], {
  unique: true,
  where: "status = 'running'",
})
export class FocusSession {
  @PrimaryGeneratedColumn('uuid') id!: string;
  @Column({ name: 'user_id', type: 'uuid' }) userId!: string;
  @ManyToOne(() => User, (user) => user.sessions, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'user_id' })
  user!: User;
  @Column({ name: 'skill_id', type: 'uuid' }) skillId!: string;
  @ManyToOne(() => Skill, (skill) => skill.sessions, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'skill_id' })
  skill!: Skill;
  @Column({ name: 'plant_id', type: 'uuid' }) plantId!: string;
  @ManyToOne(() => Plant, (plant) => plant.sessions, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'plant_id' })
  plant!: Plant;
  @Column({
    type: 'enum',
    enum: SessionStatus,
    enumName: 'focus_session_status',
    default: SessionStatus.RUNNING,
  })
  status!: SessionStatus;
  @Column({ name: 'planned_minutes', type: 'integer', default: 25 })
  plannedMinutes!: number;
  @Column({ name: 'credited_minutes', type: 'integer', default: 0 })
  creditedMinutes!: number;
  @Column({ name: 'started_at', type: 'timestamptz' }) startedAt!: Date;
  @Column({ name: 'ends_at', type: 'timestamptz' }) endsAt!: Date;
  @Column({ name: 'finished_at', type: 'timestamptz', nullable: true })
  finishedAt!: Date | null;
  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt!: Date;
  @Column({
    name: 'focused_seconds',
    type: 'integer',
    default: 0,
  })
  focusedSeconds!: number;
  @Column({
    name: 'segment_started_at',
    type: 'timestamptz',
    nullable: true,
  })
  segmentStartedAt!: Date | null;
  @Column({
    name: 'paused_at',
    type: 'timestamptz',
    nullable: true,
  })
  pausedAt!: Date | null;
}
