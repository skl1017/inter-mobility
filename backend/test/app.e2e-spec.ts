import request from 'supertest';
import { ADMIN_EMAIL } from '../src/database/seed/seed.js';
import { login, startTestApp, TEST_FRONTEND_URL, TestApp } from './app.js';
import { TEST_PASSWORDS } from './database.js';

describe('AppController (e2e)', () => {
  let testApp: TestApp;

  beforeAll(async () => {
    testApp = await startTestApp();
  });

  afterAll(async () => {
    await testApp.stop();
  });

  it('/ (GET)', () => {
    return request(testApp.app.getHttpServer())
      .get('/')
      .expect(200)
      .expect('Hello World!');
  });

  it('/api/health (GET)', () => {
    return request(testApp.app.getHttpServer())
      .get('/api/health')
      .expect(200)
      .expect({ status: 'ok' });
  });

  it('allows requests from the configured frontend origin', () => {
    return request(testApp.app.getHttpServer())
      .get('/api/health')
      .set('Origin', TEST_FRONTEND_URL)
      .expect('Access-Control-Allow-Origin', TEST_FRONTEND_URL)
      .expect(200);
  });

  it('/api/database/migrations (GET)', async () => {
    const cookie = await login(testApp.app, ADMIN_EMAIL, TEST_PASSWORDS.admin);

    const response = await request(testApp.app.getHttpServer())
      .get('/api/database/migrations')
      .set('Cookie', cookie)
      .expect(200);

    expect(response.body).toEqual({
      migrations: [
        {
          id: 1,
          timestamp: 1794909100922,
          name: 'CreateDestinations1794909100922',
        },
        {
          id: 2,
          timestamp: 1794911230292,
          name: 'CreateStudentsAndWishes1794911230292',
        },
        {
          id: 3,
          timestamp: 1794915858828,
          name: 'CreateRules1794915858828',
        },
        {
          id: 4,
          timestamp: 1796992208608,
          name: 'CreateUsersAndSessions1796992208608',
        },
        {
          id: 5,
          timestamp: 1797260000000,
          name: 'AddGenerationSeeds1797260000000',
        },
        {
          id: 6,
          timestamp: 1798700000000,
          name: 'CreateExecutions1798700000000',
        },
      ],
      count: 6,
    });
  });
});
