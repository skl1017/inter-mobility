import request from 'supertest';
import { ADMIN_EMAIL, studentEmail } from '../src/database/seed/seed.js';
import { login, startTestApp, TestApp } from './app.js';
import { TEST_PASSWORDS } from './database.js';

describe('Generation API (e2e)', () => {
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
    await http().get('/api/generation').expect(401);
    const student = await login(
      testApp.app,
      studentEmail(1),
      TEST_PASSWORDS.student,
    );
    await http().get('/api/generation').set('Cookie', student).expect(403);
  });

  it('gives the global seed and the seed used by each field', async () => {
    const { body } = await http()
      .get('/api/generation')
      .set('Cookie', admin)
      .expect(200);

    expect(body).toEqual({
      seed: 42,
      fields: [
        {
          key: 'absences',
          name: "Nombre d'absences",
          type: 'integer',
          generation: { min: 0, max: 20 },
          seed: null,
          effectiveSeed: 42,
        },
        {
          key: 'associative_life',
          name: 'Engagement associatif',
          type: 'boolean',
          generation: { probability: 0.3 },
          seed: null,
          effectiveSeed: 42,
        },
        {
          key: 'english_score',
          name: "Score d'anglais",
          type: 'integer',
          generation: { min: 0, max: 990 },
          seed: null,
          effectiveSeed: 42,
        },
        {
          key: 'gpa',
          name: 'Moyenne générale (GPA)',
          type: 'number',
          generation: { min: 0, max: 4 },
          seed: null,
          effectiveSeed: 42,
        },
        {
          key: 'wishes',
          name: 'Vœux',
          type: null,
          generation: null,
          seed: null,
          effectiveSeed: 42,
        },
      ],
    });
  });
});
