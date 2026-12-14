import { Check, Column, Entity, PrimaryColumn } from 'typeorm';

// Seeds of the generated data. A single row (id 1). The stored data is always
// the result of these seeds: they only change together with the data (see
// GenerationService and docs/adr/0010).
@Entity('generation_settings')
@Check('CHK_generation_settings_singleton', 'id = 1')
@Check('CHK_generation_settings_seed', 'seed >= 0')
@Check(
  'CHK_generation_settings_wishes_seed',
  'wishes_seed IS NULL OR wishes_seed >= 0',
)
export class GenerationSettings {
  @PrimaryColumn('integer', {
    primaryKeyConstraintName: 'PK_generation_settings',
  })
  id: number;

  // Global seed, used by every field without its own seed.
  @Column('integer')
  seed: number;

  // Own seed of the wishes; null means the global seed.
  @Column('integer', { name: 'wishes_seed', nullable: true })
  wishesSeed: number | null;
}
