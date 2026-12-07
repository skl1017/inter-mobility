import type { DataSource } from 'typeorm';
import { Destination } from '../../destinations/destination.entity.js';
import { Attribute } from '../../rules/attribute.entity.js';
import {
  INITIAL_ATTRIBUTES,
  generateStudents,
} from '../../students/generator.js';
import { Student } from '../../students/student.entity.js';
import { Wish } from '../../students/wish.entity.js';
import destinations from './destinations.json' with { type: 'json' };

export const SEED = 42;
export const STUDENT_COUNT = 1000;

export type SeedSummary = {
  destinations: number;
  attributes: number;
  students: number;
  wishes: number;
};

// Replaces destinations, students and wishes with the reference data, in a
// single transaction. Attributes are kept: the initial ones are added if
// missing, and every attribute (admin-added ones too) gets generated values.
export async function seedDatabase(
  dataSource: DataSource,
  { seed = SEED, studentCount = STUDENT_COUNT } = {},
): Promise<SeedSummary> {
  return dataSource.transaction(async (manager) => {
    // Restarting the ids gives the same ids on every run, so the same seed
    // always produces the same database.
    await manager.query(
      'TRUNCATE wishes, students, destinations RESTART IDENTITY',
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
    const insertedStudents = await manager.insert(
      Student,
      generated.map(({ attributes }) => ({ attributes })),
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
    };
  });
}
