import { Check, Column, Entity, PrimaryColumn } from 'typeorm';

export type AttributeType = 'number' | 'integer' | 'boolean';

// Generator settings, e.g. { min: 0, max: 990 } or { probability: 0.3 }.
export type GenerationParameters = Record<string, number>;

// What exists for every student: one key of the students' `attributes` map,
// with its type and the parameters used to generate its values.
@Entity('attributes')
@Check('CHK_attributes_type', `type IN ('number', 'integer', 'boolean')`)
@Check('CHK_attributes_generation', `jsonb_typeof(generation) = 'object'`)
@Check('CHK_attributes_seed', 'seed IS NULL OR seed >= 0')
export class Attribute {
  @PrimaryColumn({ primaryKeyConstraintName: 'PK_attributes' })
  key: string;

  @Column()
  name: string;

  @Column('varchar')
  type: AttributeType;

  @Column('jsonb')
  generation: GenerationParameters;

  // Own seed of this attribute; null means derived from the global seed.
  @Column('integer', { nullable: true })
  seed: number | null;
}
