import {
  Check,
  Column,
  Entity,
  OneToMany,
  PrimaryGeneratedColumn,
  type Relation,
} from 'typeorm';
import { Wish } from './wish.entity.js';

// Attribute values, keyed by attribute key (e.g. gpa, english_score).
// New attributes are added here without changing the schema.
export type StudentAttributes = Record<string, number | boolean>;

@Entity('students')
@Check('CHK_students_attributes', `jsonb_typeof(attributes) = 'object'`)
export class Student {
  @PrimaryGeneratedColumn()
  id: number;

  @Column('jsonb')
  attributes: StudentAttributes;

  @OneToMany(() => Wish, (wish) => wish.student)
  wishes: Relation<Wish>[];
}
