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
import { FocusSession } from './focus-session.entity';

export enum PlantStatus {
  ACTIVE = 'active',
  COMPLETED = 'completed',
}

@Entity('plants')
@Index('uq_plants_one_active_per_user', ['userId'], {
  unique: true,
  where: "status = 'active'",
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
  @Column({ name: 'growth_minutes', type: 'integer', default: 0 })
  growthMinutes!: number;
  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt!: Date;
  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt!: Date;
  @OneToMany(() => FocusSession, (session) => session.plant)
  sessions!: FocusSession[];
}
