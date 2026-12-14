import request from 'supertest';
import { ADMIN_EMAIL, studentEmail } from '../src/database/seed/seed.js';
import { Wish } from '../src/students/wish.entity.js';
import { login, startTestApp, TestApp } from './app.js';
import { TEST_PASSWORDS } from './database.js';

describe('Students API (e2e)', () => {
  let testApp: TestApp;
  let admin: string;
  const http = () => request(testApp.app.getHttpServer());

  beforeAll(async () => {
    testApp = await startTestApp();
    admin = await login(testApp.app, ADMIN_EMAIL, TEST_PASSWORDS.admin);
  });

  afterAll(async () => {
    await testApp.stop();
  });

  it('requires an admin session', async () => {
    await http().get('/api/students').expect(401);
    const student = await login(
      testApp.app,
      studentEmail(1),
      TEST_PASSWORDS.student,
    );
    await http().get('/api/students').set('Cookie', student).expect(403);
  });

  it('lists every student with their attributes and email', async () => {
    const { body } = await http()
      .get('/api/students')
      .set('Cookie', admin)
      .expect(200);

    expect(body).toHaveLength(3);
    expect(body.map(({ id }: { id: number }) => id)).toEqual([1, 2, 3]);
    expect(body[0]).toEqual({
      id: 1,
      email: studentEmail(1),
      attributes: expect.objectContaining({ gpa: expect.any(Number) }),
      wishes: expect.any(Array),
    });
  });

  it('orders wishes by rank, favourite first', async () => {
    const { body } = await http()
      .get('/api/students')
      .set('Cookie', admin)
      .expect(200);
    const wishes = await testApp.dataSource
      .getRepository(Wish)
      .find({ where: { studentId: 1 }, order: { rank: 'ASC' } });

    expect(body[0].wishes).toHaveLength(5);
    expect(body[0].wishes).toEqual(wishes.map((wish) => wish.destinationId));
  });

  it('never sends the password hash', async () => {
    const { text } = await http()
      .get('/api/students')
      .set('Cookie', admin)
      .expect(200);
    expect(text).not.toMatch(/password/i);
  });
});
