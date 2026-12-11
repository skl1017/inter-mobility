import {
  Check,
  Column,
  Entity,
  JoinColumn,
  OneToMany,
  OneToOne,
  PrimaryGeneratedColumn,
  type Relation,
} from 'typeorm';
import { User } from '../users/user.entity.js';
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

  // Login account. Nullable only for students created before accounts
  // existed; the seed always sets it.
  @Column('integer', { name: 'user_id', nullable: true })
  userId: number | null;

  @OneToOne(() => User, { onDelete: 'CASCADE' })
  @JoinColumn({
    name: 'user_id',
    foreignKeyConstraintName: 'FK_students_user',
  })
  user: Relation<User>;

  @OneToMany(() => Wish, (wish) => wish.student)
  wishes: Relation<Wish>[];
}
