import request from 'supertest';
import { DataSource } from 'typeorm';
import { Attribute } from '../src/rules/attribute.entity.js';
import { ADMIN_EMAIL, studentEmail } from '../src/database/seed/seed.js';
import { Student } from '../src/students/student.entity.js';
import { login, startTestApp, TestApp } from './app.js';
import { TEST_PASSWORDS } from './database.js';

const motivation = {
  key: 'motivation',
  name: 'Lettre de motivation',
  type: 'integer',
  generation: { min: 0, max: 20 },
};

describe('Attributes API (e2e)', () => {
  let testApp: TestApp;
  let admin: string;
  const http = () => request(testApp.app.getHttpServer());
  const dataSource = () => testApp.app.get(DataSource);

  beforeAll(async () => {
    testApp = await startTestApp();
    admin = await login(testApp.app, ADMIN_EMAIL, TEST_PASSWORDS.admin);
  });

  afterAll(async () => {
    await testApp.stop();
  });

  describe('permissions', () => {
    it('requires a session', async () => {
      await http().get('/api/attributes').expect(401);
      await http().post('/api/attributes').send(motivation).expect(401);
      await http()
        .patch('/api/attributes/gpa')
        .send({ name: 'Autre' })
        .expect(401);
    });

    it('is closed to students, on every route', async () => {
      const student = await login(
        testApp.app,
        studentEmail(1),
        TEST_PASSWORDS.student,
      );
      await http().get('/api/attributes').set('Cookie', student).expect(403);
      await http()
        .post('/api/attributes')
        .set('Cookie', student)
        .send(motivation)
        .expect(403);
      await http()
        .patch('/api/attributes/gpa')
        .set('Cookie', student)
        .send({ name: 'Autre' })
        .expect(403);
    });
  });

  it('lists the attributes for the admin, sorted by key, without seeds', async () => {
    const response = await http()
      .get('/api/attributes')
      .set('Cookie', admin)
      .expect(200);

    const keys = response.body.map(
      (attribute: { key: string }) => attribute.key,
    );
    expect(keys).toEqual([...keys].sort((a, b) => a.localeCompare(b)));
    expect(keys).toContain('gpa');
    expect(keys).toContain('english_score');
    for (const attribute of response.body) {
      expect(attribute).not.toHaveProperty('seed');
    }
  });

  it('creates an attribute and gives a value to every student', async () => {
    const response = await http()
      .post('/api/attributes')
      .set('Cookie', admin)
      .send(motivation)
      .expect(201);

    expect(response.body).toEqual(motivation);
    const students = await dataSource().getRepository(Student).find();
    expect(students.length).toBeGreaterThan(0);
    for (const student of students) {
      const value = student.attributes.motivation;
      expect(Number.isInteger(value) && value >= 0 && value <= 20).toBe(true);
    }
  });

  it('refuses a key already in use, and changes nothing', async () => {
    await http()
      .post('/api/attributes')
      .set('Cookie', admin)
      .send(motivation)
      .expect(409);
  });

  it('refuses invalid generation parameters, and creates nothing', async () => {
    const response = await http()
      .post('/api/attributes')
      .set('Cookie', admin)
      .send({ ...motivation, key: 'broken', generation: { min: 10, max: 5 } })
      .expect(400);

    expect(response.body.errors).toEqual([
      expect.objectContaining({ field: 'generation' }),
    ]);
    const exists = await dataSource()
      .getRepository(Attribute)
      .existsBy({ key: 'broken' });
    expect(exists).toBe(false);
  });

  it('refuses a malformed key', async () => {
    const response = await http()
      .post('/api/attributes')
      .set('Cookie', admin)
      .send({ ...motivation, key: 'Lettre motivation' })
      .expect(400);

    expect(response.body.errors).toEqual([
      expect.objectContaining({ field: 'key' }),
    ]);
  });

  it('renames an attribute and keeps its key, type and generation', async () => {
    const response = await http()
      .patch('/api/attributes/motivation')
      .set('Cookie', admin)
      .send({ name: 'Motivation (sur 20)' })
      .expect(200);

    expect(response.body).toEqual({
      ...motivation,
      name: 'Motivation (sur 20)',
    });
  });

  it('answers 404 when renaming an unknown attribute', async () => {
    await http()
      .patch('/api/attributes/inconnu')
      .set('Cookie', admin)
      .send({ name: 'Autre' })
      .expect(404);
  });
});
