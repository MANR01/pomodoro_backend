import { Column, Entity, PrimaryColumn } from 'typeorm';

@Entity({ name: 'plant_species' })
export class PlantSpecies {
  @PrimaryColumn({
    type: 'varchar',
    length: 60,
  })
  code!: string;
  @Column({
    type: 'varchar',
    length: 100,
  })
  name!: string;
  @Column({
    type: 'text',
    nullable: true,
  })
  description!: string | null;
  @Column({
    name: 'target_minutes',
    type: 'integer',
  })
  targetMinutes!: number;
  @Column({
    name: 'is_active',
    type: 'boolean',
    default: true,
  })
  isActive!: boolean;
  @Column({
    name: 'sort_order',
    type: 'integer',
    default: 0,
  })
  sortOrder!: number;
}
