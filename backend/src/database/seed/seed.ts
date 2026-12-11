import argon2 from 'argon2';
import type { DataSource } from 'typeorm';
import { Destination } from '../../destinations/destination.entity.js';
import { Attribute } from '../../rules/attribute.entity.js';
import {
  INITIAL_ATTRIBUTES,
  generateStudents,
} from '../../students/generator.js';
import { Student } from '../../students/student.entity.js';
import { Wish } from '../../students/wish.entity.js';
import { User } from '../../users/user.entity.js';
import destinations from './destinations.json' with { type: 'json' };

export const SEED = 42;
export const STUDENT_COUNT = 1000;

// Reserved domain (RFC 2606): fictional accounts, no real mailbox.
const ACCOUNT_DOMAIN = 'inter-mobility.example';
export const ADMIN_EMAIL = `admin@${ACCOUNT_DOMAIN}`;

// Email of the n-th generated student, n starting at 1.
export function studentEmail(n: number): string {
  return `etudiant${n}@${ACCOUNT_DOMAIN}`;
}

// Demo passwords, read from the environment by the seed command.
export type SeedPasswords = { student: string; admin: string };

export type SeedSummary = {
  destinations: number;
  attributes: number;
  students: number;
  wishes: number;
  accounts: number;
};

// Replaces destinations, students, wishes and accounts with the reference
// data, in a single transaction. Attributes are kept: the initial ones are
// added if missing, and every attribute (admin-added ones too) gets generated
// values. Every student gets an account, plus one admin account.
export async function seedDatabase(
  dataSource: DataSource,
  {
    passwords,
    seed = SEED,
    studentCount = STUDENT_COUNT,
  }: { passwords: SeedPasswords; seed?: number; studentCount?: number },
): Promise<SeedSummary> {
  // One hash shared by all students: they have the same demo password, and
  // hashing 1 000 times would take minutes.
  const studentHash = await argon2.hash(passwords.student);
  const adminHash = await argon2.hash(passwords.admin);

  return dataSource.transaction(async (manager) => {
    // Restarting the ids gives the same ids on every run, so the same seed
    // always produces the same database.
    await manager.query(
      'TRUNCATE wishes, students, destinations, sessions, users RESTART IDENTITY',
    );

    // Only the entity's columns are inserted; coordinatesSourceUrl stays in
    // the JSON file as documentation of the source.
    const insertedDestinations = await manager.insert(
      Destination,
      destinations,
    );
    const destinationIds = insertedDestinations.identifiers.map(
      ({ id }) => id as number,
    );

    await manager
      .createQueryBuilder()
      .insert()
      .into(Attribute)
      .values(INITIAL_ATTRIBUTES)
      .orIgnore()
      .execute();
    const attributes = await manager.find(Attribute);

    const generated = generateStudents({
      seed,
      count: studentCount,
      attributes,
      destinationIds,
    });
    const insertedUsers = await manager.insert(
      User,
      generated.map((_, index) => ({
        email: studentEmail(index + 1),
        passwordHash: studentHash,
        role: 'student' as const,
      })),
    );
    await manager.insert(User, {
      email: ADMIN_EMAIL,
      passwordHash: adminHash,
      role: 'admin',
    });
    const insertedStudents = await manager.insert(
      Student,
      generated.map(({ attributes }, index) => ({
        attributes,
        userId: insertedUsers.identifiers[index].id as number,
      })),
    );
    const wishes = generated.flatMap(({ wishes }, index) =>
      wishes.map((destinationId, rank) => ({
        studentId: insertedStudents.identifiers[index].id as number,
        destinationId,
        rank: rank + 1,
      })),
    );
    await manager.insert(Wish, wishes);

    return {
      destinations: destinationIds.length,
      attributes: attributes.length,
      students: generated.length,
      wishes: wishes.length,
      accounts: insertedUsers.identifiers.length + 1,
    };
  });
}
