import {
  Check,
  Column,
  Entity,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
  type Relation,
  Unique,
} from 'typeorm';
import { Attribute } from './attribute.entity.js';
import { Configuration } from './configuration.entity.js';

export type ThresholdType = 'minimum' | 'maximum';

// How a configuration uses an attribute: weight, divisor, optional
// eliminating threshold (raw value) and rank in the tie-break order.
@Entity('criteria')
@Check('CHK_criteria_divisor', 'divisor > 0')
@Check(
  'CHK_criteria_threshold_type',
  `threshold_type IN ('minimum', 'maximum')`,
)
@Check(
  'CHK_criteria_threshold',
  '(threshold_type IS NULL) = (threshold_value IS NULL)',
)
@Check('CHK_criteria_tie_break_rank', 'tie_break_rank >= 1')
@Unique('UQ_criteria_configuration_attribute', [
  'configurationId',
  'attributeKey',
])
@Unique('UQ_criteria_configuration_tie_break_rank', [
  'configurationId',
  'tieBreakRank',
])
export class Criterion {
  @PrimaryGeneratedColumn({ primaryKeyConstraintName: 'PK_criteria' })
  id: number;

  @Column({ name: 'configuration_id' })
  configurationId: number;

  @Column({ name: 'attribute_key' })
  attributeKey: string;

  // Negative when a high value is unfavourable (e.g. absences).
  @Column('double precision')
  weight: number;

  // Brings the value between 0 and 1.
  @Column('double precision')
  divisor: number;

  @Column('varchar', { name: 'threshold_type', nullable: true })
  thresholdType: ThresholdType | null;

  @Column('double precision', { name: 'threshold_value', nullable: true })
  thresholdValue: number | null;

  @Column('integer', { name: 'tie_break_rank' })
  tieBreakRank: number;

  @ManyToOne(() => Configuration, (configuration) => configuration.criteria, {
    onDelete: 'CASCADE',
  })
  @JoinColumn({
    name: 'configuration_id',
    foreignKeyConstraintName: 'FK_criteria_configuration',
  })
  configuration: Relation<Configuration>;

  @ManyToOne(() => Attribute)
  @JoinColumn({
    name: 'attribute_key',
    referencedColumnName: 'key',
    foreignKeyConstraintName: 'FK_criteria_attribute',
  })
  attribute: Relation<Attribute>;
}
