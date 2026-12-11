import {
  Check,
  Column,
  Entity,
  JoinColumn,
  ManyToOne,
  PrimaryColumn,
  type Relation,
  Unique,
} from 'typeorm';
import { Destination } from '../destinations/destination.entity.js';
import { Student } from './student.entity.js';

// A student's choice of a destination. The primary key forbids two wishes
// for the same destination; ranks 1 to 5, each used once, cap wishes at 5.
@Entity('wishes')
@Check('CHK_wishes_rank', 'rank BETWEEN 1 AND 5')
@Unique('UQ_wishes_student_rank', ['studentId', 'rank'])
export class Wish {
  @PrimaryColumn({ name: 'student_id', primaryKeyConstraintName: 'PK_wishes' })
  studentId: number;

  @PrimaryColumn({
    name: 'destination_id',
    primaryKeyConstraintName: 'PK_wishes',
  })
  destinationId: number;

  @Column('integer')
  rank: number;

  @ManyToOne(() => Student, (student) => student.wishes, {
    onDelete: 'CASCADE',
  })
  @JoinColumn({
    name: 'student_id',
    foreignKeyConstraintName: 'FK_wishes_student',
  })
  student: Relation<Student>;

  @ManyToOne(() => Destination)
  @JoinColumn({
    name: 'destination_id',
    foreignKeyConstraintName: 'FK_wishes_destination',
  })
  destination: Relation<Destination>;
}
