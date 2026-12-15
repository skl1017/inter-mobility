import argon2 from 'argon2';
import type { DataSource } from 'typeorm';
import { Destination } from '../../destinations/destination.entity.js';
import { Attribute } from '../../rules/attribute.entity.js';
import { Configuration } from '../../rules/configuration.entity.js';
import { Criterion } from '../../rules/criterion.entity.js';
import { GenerationSettings } from '../../students/generation-settings.entity.js';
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

// Example configuration of docs/rules-engine.md, so an assignment can be run
// right after the seed. The admin can change it or create others.
export const DEFAULT_CONFIGURATION = {
  name: 'Configuration par défaut',
  algorithm: 'gale-shapley',
  // In tie-break order.
  criteria: [
    { attributeKey: 'gpa', weight: 0.5, divisor: 4 },
    {
      attributeKey: 'english_score',
      weight: 0.3,
      divisor: 990,
      thresholdType: 'minimum' as const,
      thresholdValue: 600,
    },
    {
      attributeKey: 'absences',
      weight: -0.1,
      divisor: 20,
      thresholdType: 'maximum' as const,
      thresholdValue: 10,
    },
    { attributeKey: 'associative_life', weight: 0.2, divisor: 1 },
  ],
};

// Demo passwords, read from the environment by the seed command.
export type SeedPasswords = { student: string; admin: string };

export type SeedSummary = {
  destinations: number;
  attributes: number;
  students: number;
  wishes: number;
  accounts: number;
  configurations: number;
};

// Replaces destinations, students, wishes and accounts with the reference
// data, in a single transaction. The seed is stored in generation_settings. Attributes are kept: the initial ones are
// added if missing, and every attribute (admin-added ones too) gets generated
// values. Every student gets an account, plus one admin account.
// Configurations are kept too: the default one is added if missing.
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

    // The data is generated from this seed alone: the stored seeds describe
    // it, so the own seeds of the fields are cleared (see docs/adr/0010).
    await manager.upsert(
      GenerationSettings,
      { id: 1, seed, wishesSeed: null },
      ['id'],
    );
    await manager
      .createQueryBuilder()
      .update(Attribute)
      .set({ seed: null })
      .execute();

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

    if (
      !(await manager.existsBy(Configuration, {
        name: DEFAULT_CONFIGURATION.name,
      }))
    ) {
      const { name, algorithm, criteria } = DEFAULT_CONFIGURATION;
      const { identifiers } = await manager.insert(Configuration, {
        name,
        algorithm,
      });
      await manager.insert(
        Criterion,
        criteria.map((criterion, index) => ({
          ...criterion,
          configurationId: identifiers[0].id as number,
          tieBreakRank: index + 1,
        })),
      );
    }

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
      configurations: await manager.count(Configuration),
    };
  });
}
