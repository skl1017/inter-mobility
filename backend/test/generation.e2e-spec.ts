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

  describe('POST /api/generation/regenerate', () => {
    const regenerate = (body: unknown, cookie = admin) =>
      http()
        .post('/api/generation/regenerate')
        .set('Cookie', cookie)
        .send(body);
    const students = async () =>
      (await http().get('/api/students').set('Cookie', admin).expect(200)).body;
    // Taken before any regeneration of this block: the starting data.
    let starting: unknown;
    beforeAll(async () => {
      starting = await students();
    });

    it('requires an admin session', async () => {
      await http()
        .post('/api/generation/regenerate')
        .send({ targets: 'all' })
        .expect(401);
      const student = await login(
        testApp.app,
        studentEmail(1),
        TEST_PASSWORDS.student,
      );
      await regenerate({ targets: 'all' }, student).expect(403);
    });

    it('refuses an invalid request, with the field in error', async () => {
      const { body } = await regenerate({ seed: 7, targets: ['gpa'] }).expect(
        400,
      );
      expect(body.errors.map(({ field }: { field: string }) => field)).toEqual([
        'seed',
      ]);
      await regenerate({ targets: ['langue'] }).expect(400);
      await regenerate({ seed: -1, targets: 'all' }).expect(400);
    });

    it('regenerates everything with a new seed, keeping ids, accounts and the session', async () => {
      const before = await students();

      const { body } = await regenerate({ seed: 7, targets: 'all' }).expect(
        200,
      );

      expect(body.regenerated).toEqual([
        'absences',
        'associative_life',
        'english_score',
        'gpa',
        'wishes',
      ]);
      expect(body.studentCount).toBe(3);
      expect(body.generation.seed).toBe(7);

      const after = await students();
      expect(after.map(({ id }: { id: number }) => id)).toEqual(
        before.map(({ id }: { id: number }) => id),
      );
      expect(after.map(({ email }: { email: string }) => email)).toEqual(
        before.map(({ email }: { email: string }) => email),
      );
      expect(after).not.toEqual(before);

      await http().get('/api/auth/me').set('Cookie', admin).expect(200);
      await login(testApp.app, studentEmail(1), TEST_PASSWORDS.student);
    });

    it('gives back the starting data with the starting seed', async () => {
      await regenerate({ seed: 42, targets: 'all' }).expect(200);
      expect(await students()).toEqual(starting);
    });

    it('changes only the field whose own seed is set', async () => {
      const before = await students();

      await regenerate({ seeds: { gpa: 5 }, targets: ['gpa'] }).expect(200);
      const after = await students();
      expect(
        after.map(
          (s: { attributes: { english_score: number } }) =>
            s.attributes.english_score,
        ),
      ).toEqual(
        before.map(
          (s: { attributes: { english_score: number } }) =>
            s.attributes.english_score,
        ),
      );
      expect(after.map((s: { wishes: number[] }) => s.wishes)).toEqual(
        before.map((s: { wishes: number[] }) => s.wishes),
      );
      const { body } = await http()
        .get('/api/generation')
        .set('Cookie', admin)
        .expect(200);
      expect(
        body.fields.find((f: { key: string }) => f.key === 'gpa'),
      ).toMatchObject({
        seed: 5,
        effectiveSeed: 5,
      });

      await regenerate({ seeds: { gpa: null }, targets: ['gpa'] }).expect(200);
      const cleared = await http()
        .get('/api/generation')
        .set('Cookie', admin)
        .expect(200);
      expect(
        cleared.body.fields.find((f: { key: string }) => f.key === 'gpa'),
      ).toMatchObject({
        seed: null,
        effectiveSeed: 42,
      });
    });

    it('regenerates the wishes with their own seed, still five distinct per student', async () => {
      const before = await students();

      await regenerate({ seeds: { wishes: 9 }, targets: ['wishes'] }).expect(
        200,
      );

      const after = await students();
      expect(after).not.toEqual(before);
      for (const student of after) {
        expect(student.wishes).toHaveLength(5);
        expect(new Set(student.wishes).size).toBe(5);
      }
    });

    it('lets assignments run after a regeneration, with other results', async () => {
      const configurations = await http()
        .get('/api/configurations')
        .set('Cookie', admin)
        .expect(200);
      const { body } = await http()
        .post('/api/simulations')
        .set('Cookie', admin)
        .send({ configurationId: configurations.body[0].id })
        .expect(200);
      expect(body.statistics).toBeDefined();
    });
  });
});
