import {
  Column,
  CreateDateColumn,
  Entity,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
  type Relation,
} from 'typeorm';
import { Configuration } from '../rules/configuration.entity.js';
import type { ConfigurationDto } from '../rules/dto/configuration.dto.js';
import type { SnapshotInput } from './snapshot.js';
import type {
  AssignmentStatistics,
  RoundSummary,
  StudentOutcome,
} from './summary.js';

// A saved assignment run. Immutable: it copies everything it was computed
// from, so it can be replayed whatever happens to the rest of the database.
@Entity('executions')
export class Execution {
  @PrimaryGeneratedColumn({ primaryKeyConstraintName: 'PK_executions' })
  id: number;

  // Where the parameters came from; null once that configuration is deleted.
  @Column('integer', { name: 'configuration_id', nullable: true })
  configurationId: number | null;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date;

  // Copy of the configuration, with the algorithm really used.
  @Column('jsonb')
  parameters: ConfigurationDto;

  // Copy of the students (attributes, wishes) and of the destinations.
  @Column('jsonb')
  input: SnapshotInput;

  @Column('jsonb')
  statistics: AssignmentStatistics;

  @Column('jsonb')
  rounds: RoundSummary[];

  @Column('jsonb')
  results: StudentOutcome[];

  @ManyToOne(() => Configuration, { onDelete: 'SET NULL' })
  @JoinColumn({
    name: 'configuration_id',
    foreignKeyConstraintName: 'FK_executions_configuration',
  })
  configuration: Relation<Configuration> | null;
}
