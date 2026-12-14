import request from 'supertest';
import { ADMIN_EMAIL, studentEmail } from '../src/database/seed/seed.js';
import { login, startTestApp, TestApp } from './app.js';
import { TEST_PASSWORDS } from './database.js';

describe('Destinations API (e2e)', () => {
  let testApp: TestApp;
  let student: string;
  const http = () => request(testApp.app.getHttpServer());
  const list = (query = '') =>
    http().get(`/api/destinations${query}`).set('Cookie', student);

  beforeAll(async () => {
    testApp = await startTestApp();
    student = await login(testApp.app, studentEmail(1), TEST_PASSWORDS.student);
  });

  afterAll(async () => {
    await testApp.stop();
  });

  it('requires a session, student or admin', async () => {
    await http().get('/api/destinations').expect(401);
    const admin = await login(testApp.app, ADMIN_EMAIL, TEST_PASSWORDS.admin);
    await http().get('/api/destinations').set('Cookie', admin).expect(200);
  });

  it('returns the first page of 20 destinations, sorted by name', async () => {
    const { body } = await list().expect(200);

    expect(body).toMatchObject({ page: 1, limit: 20, total: 50 });
    expect(body.items).toHaveLength(20);
    const names = body.items.map(({ name }: { name: string }) => name);
    expect(names).toEqual([...names].sort((a, b) => a.localeCompare(b)));
    expect(body.items[0]).toEqual(
      expect.objectContaining({
        id: expect.any(Number),
        city: expect.any(String),
        country: expect.any(String),
        seats: expect.any(Number),
        minGpa: expect.any(Number),
        minEnglishScore: expect.any(Number),
        sourceUrl: expect.any(String),
      }),
    );
  });

  it('returns the whole catalogue with limit=100', async () => {
    const { body } = await list('?limit=100').expect(200);
    expect(body.items).toHaveLength(50);
  });

  it('pages through the catalogue without overlap', async () => {
    const first = await list('?limit=30').expect(200);
    const second = await list('?page=2&limit=30').expect(200);

    expect(second.body.items).toHaveLength(20);
    const ids = [...first.body.items, ...second.body.items].map(
      ({ id }: { id: number }) => id,
    );
    expect(new Set(ids).size).toBe(50);
  });

  it.each(['?limit=0', '?limit=101', '?page=abc'])(
    'rejects %s with 400',
    async (query) => {
      const { body } = await list(query).expect(400);
      expect(body.errors).toHaveLength(1);
    },
  );
});
