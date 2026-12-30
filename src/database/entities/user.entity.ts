import {
  Column,
  CreateDateColumn,
  Entity,
  OneToMany,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import { Skill } from './skill.entity';
import { FocusSession } from './focus-session.entity';
import { Plant } from './plant.entity';
import { OnboardingStatus } from '@database/enum/onboarding-status';

@Entity('users')
export class User {
  @PrimaryGeneratedColumn('uuid') id!: string;
  @Column({ type: 'varchar', length: 120 }) name!: string;
  @Column({ type: 'varchar', length: 254, unique: true }) email!: string;
  @Column({ name: 'password_hash', type: 'varchar', length: 255 })
  passwordHash!: string;
  @Column({ name: 'is_active', type: 'boolean', default: true })
  isActive!: boolean;
  @Column({ name: 'is_admin', type: 'boolean', default: false })
  isAdmin!: boolean;
  // Las lecturas de perfil/auth no deben ver ni sobreescribir el recorrido.
  @Column({
    name: 'onboarding_status',
    type: 'varchar',
    length: 12,
    default: OnboardingStatus.Pending,
    select: false,
  })
  onboardingStatus!: OnboardingStatus;
  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt!: Date;
  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt!: Date;
  @OneToMany(() => Skill, (skill) => skill.user) skills!: Skill[];
  @OneToMany(() => FocusSession, (session) => session.user)
  sessions!: FocusSession[];
  @OneToMany(() => Plant, (plant) => plant.user) plants!: Plant[];
}
