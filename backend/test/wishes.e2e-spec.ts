import request from 'supertest';
import { ADMIN_EMAIL, studentEmail } from '../src/database/seed/seed.js';
import { Destination } from '../src/destinations/destination.entity.js';
import { Student } from '../src/students/student.entity.js';
import { Wish } from '../src/students/wish.entity.js';
import { login, startTestApp, TestApp } from './app.js';
import { TEST_PASSWORDS } from './database.js';

describe('Wishes API (e2e)', () => {
  let testApp: TestApp;
  let student: string;
  let destinationIds: number[];
  const http = () => request(testApp.app.getHttpServer());
  const putWishes = (body: object, cookie = student) =>
    http().put('/api/me/wishes').set('Cookie', cookie).send(body);

  // Destination ids of a student's wishes, read in the database, by rank.
  async function storedWishes(studentNumber: number): Promise<number[]> {
    const { id } = await testApp.dataSource
      .getRepository(Student)
      .findOneOrFail({
        where: { user: { email: studentEmail(studentNumber) } },
      });
    const wishes = await testApp.dataSource
      .getRepository(Wish)
      .find({ where: { studentId: id }, order: { rank: 'ASC' } });
    return wishes.map((wish) => wish.destinationId);
  }

  beforeAll(async () => {
    testApp = await startTestApp();
    student = await login(testApp.app, studentEmail(1), TEST_PASSWORDS.student);
    const destinations = await testApp.dataSource
      .getRepository(Destination)
      .find({ order: { id: 'ASC' } });
    destinationIds = destinations.map((destination) => destination.id);
  });

  afterAll(async () => {
    await testApp.stop();
  });

  it('requires a student session', async () => {
    await http().get('/api/me/wishes').expect(401);
    await http().put('/api/me/wishes').send({ destinationIds: [] }).expect(401);
    const admin = await login(testApp.app, ADMIN_EMAIL, TEST_PASSWORDS.admin);
    await http().get('/api/me/wishes').set('Cookie', admin).expect(403);
    await putWishes({ destinationIds: [] }, admin).expect(403);
  });

  it('lists the wishes of the logged-in student, favourite first', async () => {
    const { body } = await http()
      .get('/api/me/wishes')
      .set('Cookie', student)
      .expect(200);

    expect(body.map((wish: { rank: number }) => wish.rank)).toEqual([
      1, 2, 3, 4, 5,
    ]);
    expect(
      body.map((wish: { destination: { id: number } }) => wish.destination.id),
    ).toEqual(await storedWishes(1));
    expect(Object.keys(body[0].destination).sort()).toEqual([
      'city',
      'country',
      'id',
      'name',
    ]);
  });

  it('replaces every wish, the order of the list giving the rank', async () => {
    const chosen = [destinationIds[4], destinationIds[0], destinationIds[9]];
    const { body } = await putWishes({ destinationIds: chosen }).expect(200);

    expect(body).toEqual(
      chosen.map((id, index) => ({
        rank: index + 1,
        destination: expect.objectContaining({ id }),
      })),
    );
    expect(await storedWishes(1)).toEqual(chosen);
  });

  it('accepts an empty list, which removes every wish', async () => {
    const { body } = await putWishes({ destinationIds: [] }).expect(200);

    expect(body).toEqual([]);
    expect(await storedWishes(1)).toEqual([]);
  });

  it('refuses an invalid list and keeps the previous wishes', async () => {
    const kept = [destinationIds[1], destinationIds[2]];
    await putWishes({ destinationIds: kept }).expect(200);

    const duplicate = await putWishes({
      destinationIds: [destinationIds[1], destinationIds[1]],
    }).expect(400);
    expect(duplicate.body.errors).toEqual([
      {
        field: 'destinationIds[1]',
        message: `La destination ${destinationIds[1]} est déjà choisie en vœu 1. Choisissez une autre destination.`,
      },
    ]);
    await putWishes({ destinationIds: destinationIds.slice(0, 6) }).expect(400);

    expect(await storedWishes(1)).toEqual(kept);
  });

  it('names a destination missing from the catalogue', async () => {
    const { body } = await putWishes({
      destinationIds: [destinationIds[0], 9999],
    }).expect(400);

    expect(body).toMatchObject({
      message: 'Les vœux ne sont pas valides.',
      errors: [
        {
          field: 'destinationIds[1]',
          message:
            "La destination 9999 n'existe pas. Choisissez une destination du catalogue.",
        },
      ],
    });
  });

  it('changes only the wishes of the logged-in student', async () => {
    const before = await storedWishes(2);

    await putWishes({
      studentId: 2,
      destinationIds: [destinationIds[3]],
    }).expect(200);

    expect(await storedWishes(2)).toEqual(before);
    expect(await storedWishes(1)).toEqual([destinationIds[3]]);
  });
});
