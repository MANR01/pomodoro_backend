import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  OneToMany,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';

import { User } from './user.entity';
import { Skill } from './skill.entity';
import { FocusSession } from './focus-session.entity';
import { PlantSpecies } from './plant-species.entity';

import { PlantStatus } from '@database/enum/plant.status';

@Entity('plants')
@Index('uq_plants_one_selected_per_user', ['userId'], {
  unique: true,
  where: 'is_selected = true',
})
export class Plant {
  @PrimaryGeneratedColumn('uuid') id!: string;
  @Column({ name: 'user_id', type: 'uuid' }) userId!: string;
  @ManyToOne(() => User, (user) => user.plants, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'user_id' })
  user!: User;
  @Column({ type: 'varchar', length: 60, default: 'basic' }) species!: string;
  @Column({
    type: 'enum',
    enum: PlantStatus,
    enumName: 'plant_status',
    default: PlantStatus.ACTIVE,
  })
  status!: PlantStatus;
  @Column({ name: 'is_selected', type: 'boolean', default: false })
  isSelected!: boolean;
  @Column({ name: 'growth_minutes', type: 'integer', default: 0 })
  growthMinutes!: number;
  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt!: Date;
  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt!: Date;
  @OneToMany(() => FocusSession, (session) => session.plant)
  sessions!: FocusSession[];
  @Column({ name: 'skill_id', type: 'uuid' })
  skillId!: string;
  @ManyToOne(() => Skill, {
    nullable: false,
    onDelete: 'RESTRICT',
  })
  @JoinColumn({ name: 'skill_id' })
  skill!: Skill;
  @ManyToOne(() => PlantSpecies, {
    onDelete: 'RESTRICT',
  })
  @JoinColumn({
    name: 'species',
    referencedColumnName: 'code',
  })
  plantSpecies!: PlantSpecies;
}
