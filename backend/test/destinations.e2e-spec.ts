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

  describe('filters', () => {
    type Item = {
      id: number;
      name: string;
      city: string;
      country: string;
      seats: number;
      minGpa: number;
      minEnglishScore: number;
    };
    const items = async (query: string): Promise<Item[]> =>
      (await list(`?limit=100&${query}`).expect(200)).body.items;

    it('keeps the destinations of one country', async () => {
      const result = await items('country=Canada');

      expect(result.length).toBeGreaterThan(0);
      expect(result.every((d) => d.country === 'Canada')).toBe(true);
    });

    it('searches the name or the city, case insensitive', async () => {
      const byCity = await items('q=tokyo');
      const byName = await items('q=UNIVERSITY%20OF%20TOKYO');

      expect(byCity.map((d) => d.city)).toContain('Tokyo');
      expect(byName.map((d) => d.name)).toEqual(['University of Tokyo']);
      expect(await items('q=%25')).toEqual([]);
    });

    it('keeps what a score and a GPA get into, and enough seats', async () => {
      const result = await items('englishScore=800&gpa=3.2&minSeats=10');

      expect(result.length).toBeGreaterThan(0);
      for (const d of result) {
        expect(d.minEnglishScore).toBeLessThanOrEqual(800);
        expect(d.minGpa).toBeLessThanOrEqual(3.2);
        expect(d.seats).toBeGreaterThanOrEqual(10);
      }
    });

    it('combines the filters and counts the matches on every page', async () => {
      const all = await items('country=%C3%89tats-Unis');
      const { body } = await list(
        '?limit=1&country=%C3%89tats-Unis&minSeats=1',
      ).expect(200);

      expect(body.items).toHaveLength(1);
      expect(body.total).toBe(all.length);
      expect(await items('country=Japon&q=Oxford')).toEqual([]);
    });

    it('rejects an invalid filter with 400', async () => {
      const { body } = await list('?gpa=5').expect(400);
      expect(body.errors).toEqual([
        { field: 'gpa', message: expect.any(String) },
      ]);
    });
  });

  describe('detail and countries', () => {
    it('returns one destination by id', async () => {
      const [first] = (await list('?limit=1').expect(200)).body.items;
      const { body } = await http()
        .get(`/api/destinations/${first.id}`)
        .set('Cookie', student)
        .expect(200);

      expect(body).toEqual(first);
    });

    it('answers 404 for an unknown id and 400 for a text', async () => {
      const { body } = await http()
        .get('/api/destinations/9999')
        .set('Cookie', student)
        .expect(404);
      expect(body.message).toBe("La destination 9999 n'existe pas.");
      await http()
        .get('/api/destinations/abc')
        .set('Cookie', student)
        .expect(400);
    });

    it('lists each country once, in alphabetical order', async () => {
      const { body } = await http()
        .get('/api/destinations/countries')
        .set('Cookie', student)
        .expect(200);

      expect(new Set(body).size).toBe(body.length);
      expect(body).toEqual(
        [...body].sort((a: string, b: string) => a.localeCompare(b, 'fr')),
      );
      expect(body).toContain('Japon');
    });

    it('requires a session', async () => {
      await http().get('/api/destinations/1').expect(401);
      await http().get('/api/destinations/countries').expect(401);
    });
  });
});
