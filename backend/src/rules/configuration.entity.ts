import {
  Column,
  Entity,
  OneToMany,
  PrimaryGeneratedColumn,
  type Relation,
} from 'typeorm';
import { Criterion } from './criterion.entity.js';

// A set of criteria and the algorithm used for an assignment.
@Entity('configurations')
export class Configuration {
  @PrimaryGeneratedColumn({ primaryKeyConstraintName: 'PK_configurations' })
  id: number;

  @Column()
  name: string;

  @Column()
  algorithm: string;

  @OneToMany(() => Criterion, (criterion) => criterion.configuration)
  criteria: Relation<Criterion>[];
}
