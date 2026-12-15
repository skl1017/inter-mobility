import request from 'supertest';
import { ADMIN_EMAIL, studentEmail } from '../src/database/seed/seed.js';
import { login, startTestApp, TestApp } from './app.js';
import { TEST_PASSWORDS } from './database.js';

describe('Attributes API (e2e)', () => {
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

  it('requires a session', async () => {
    await http().get('/api/attributes').expect(401);
  });

  it('is closed to students', async () => {
    const student = await login(
      testApp.app,
      studentEmail(1),
      TEST_PASSWORDS.student,
    );
    await http().get('/api/attributes').set('Cookie', student).expect(403);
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
});
