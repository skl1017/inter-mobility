import { Check, Column, Entity, PrimaryGeneratedColumn } from 'typeorm';

export type Role = 'student' | 'admin';

// A login account. No public sign-up: accounts are created by the seed.
@Entity('users')
@Check('CHK_users_role', `role IN ('student', 'admin')`)
export class User {
  @PrimaryGeneratedColumn({ primaryKeyConstraintName: 'PK_users' })
  id: number;

  @Column({ unique: true })
  email: string;

  // argon2id hash; the password itself is never stored.
  @Column({ name: 'password_hash' })
  passwordHash: string;

  @Column('varchar')
  role: Role;
}
