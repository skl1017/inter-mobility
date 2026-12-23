import { Injectable, NotFoundException } from '@nestjs/common';
import { DataSource, type EntityManager, In } from 'typeorm';
import { Destination } from '../destinations/destination.entity.js';
import type { User } from '../users/user.entity.js';
import { invalidWishes, type WishesDto } from './dto/wishes.dto.js';
import { Student } from './student.entity.js';
import { Wish } from './wish.entity.js';

export type WishView = {
  rank: number;
  destination: Pick<Destination, 'id' | 'name' | 'city' | 'country'>;
};

// Wishes of the logged-in student. Every method takes the account from the
// session, never an id sent by the client: a student only reaches their own
// wishes.
@Injectable()
export class WishesService {
  constructor(private readonly dataSource: DataSource) {}

  // Wishes of the student, favourite first.
  async list(user: User): Promise<WishView[]> {
    const student = await findStudent(this.dataSource.manager, user);
    return listWishes(this.dataSource.manager, student.id);
  }

  // Replaces every wish by the list sent, in one transaction: the position in
  // the list gives the rank. Refuses the list if a destination is unknown.
  async replace(
    user: User,
    { destinationIds }: WishesDto,
  ): Promise<WishView[]> {
    return this.dataSource.transaction(async (manager) => {
      const student = await findStudent(manager, user);
      await checkDestinationsExist(manager, destinationIds);
      await saveWishes(manager, student.id, destinationIds);
      return listWishes(manager, student.id);
    });
  }
}

// Student record linked to the account; 404 for an account without one.
async function findStudent(
  manager: EntityManager,
  user: User,
): Promise<Student> {
  const student = await manager.findOneBy(Student, { userId: user.id });
  if (!student) {
    throw new NotFoundException(
      "Aucun dossier étudiant n'est lié à ce compte.",
    );
  }
  return student;
}

// Wishes of a student with their destination, favourite first.
async function listWishes(
  manager: EntityManager,
  studentId: number,
): Promise<WishView[]> {
  const wishes = await manager.find(Wish, {
    where: { studentId },
    relations: { destination: true },
    order: { rank: 'ASC' },
  });
  return wishes.map(({ rank, destination: { id, name, city, country } }) => ({
    rank,
    destination: { id, name, city, country },
  }));
}

// Deletes the wishes of a student, then saves the new list: the position in
// the list gives the rank. An empty list leaves the student without wishes.
async function saveWishes(
  manager: EntityManager,
  studentId: number,
  destinationIds: number[],
): Promise<void> {
  await manager.delete(Wish, { studentId });
  if (destinationIds.length === 0) return;
  await manager.insert(
    Wish,
    destinationIds.map((destinationId, index) => ({
      studentId,
      destinationId,
      rank: index + 1,
    })),
  );
}

// 400 naming each destination id that is not in the catalogue.
async function checkDestinationsExist(
  manager: EntityManager,
  destinationIds: number[],
): Promise<void> {
  if (destinationIds.length === 0) return;
  const found = await manager.findBy(Destination, { id: In(destinationIds) });
  const known = new Set(found.map((destination) => destination.id));
  const errors = destinationIds
    .map((id, index) => ({ id, index }))
    .filter(({ id }) => !known.has(id))
    .map(({ id, index }) => ({
      field: `destinationIds[${index}]`,
      message: `La destination ${id} n'existe pas. Choisissez une destination du catalogue.`,
    }));
  if (errors.length > 0) throw invalidWishes(errors);
}
