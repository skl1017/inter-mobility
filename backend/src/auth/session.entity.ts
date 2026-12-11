import {
  Column,
  Entity,
  JoinColumn,
  ManyToOne,
  PrimaryColumn,
  type Relation,
} from 'typeorm';
import { User } from '../users/user.entity.js';

// A logged-in session. The id is the SHA-256 of the cookie token: a leaked
// table does not give usable cookies.
@Entity('sessions')
export class Session {
  @PrimaryColumn({ length: 64, primaryKeyConstraintName: 'PK_sessions' })
  id: string;

  @Column({ name: 'user_id' })
  userId: number;

  @Column('timestamptz', { name: 'expires_at' })
  expiresAt: Date;

  @ManyToOne(() => User, { onDelete: 'CASCADE' })
  @JoinColumn({
    name: 'user_id',
    foreignKeyConstraintName: 'FK_sessions_user',
  })
  user: Relation<User>;
}
