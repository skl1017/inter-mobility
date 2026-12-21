import request from 'supertest';
import { ADMIN_EMAIL, studentEmail } from '../src/database/seed/seed.js';
import { Attribute } from '../src/rules/attribute.entity.js';
import { Configuration } from '../src/rules/configuration.entity.js';
import { Criterion } from '../src/rules/criterion.entity.js';
import { login, startTestApp, TestApp } from './app.js';
import { TEST_PASSWORDS } from './database.js';

describe('Simulations API (e2e)', () => {
  let testApp: TestApp;
  let admin: string;
  const http = () => request(testApp.app.getHttpServer());
  const simulate = (body: object) =>
    http().post('/api/simulations').set('Cookie', admin).send(body);

  // A configuration with one criterion on the GPA, without threshold.
  async function createGpaConfiguration(
    algorithm = 'gale-shapley',
  ): Promise<number> {
    const { id } = await testApp.dataSource
      .getRepository(Configuration)
      .save({ name: 'GPA seul', algorithm });
    await testApp.dataSource.getRepository(Criterion).insert({
      configurationId: id,
      attributeKey: 'gpa',
      weight: 1,
      divisor: 4,
      thresholdType: null,
      thresholdValue: null,
      tieBreakRank: 1,
    });
    return id;
  }

  beforeAll(async () => {
    testApp = await startTestApp();
    admin = await login(testApp.app, ADMIN_EMAIL, TEST_PASSWORDS.admin);
  });

  afterAll(async () => {
    await testApp.stop();
  });

  it('requires an admin session', async () => {
    await http()
      .post('/api/simulations')
      .send({ configurationId: 1 })
      .expect(401);
    const student = await login(
      testApp.app,
      studentEmail(1),
      TEST_PASSWORDS.student,
    );
    await http()
      .post('/api/simulations')
      .set('Cookie', student)
      .send({ configurationId: 1 })
      .expect(403);
  });

  it('runs the default configuration on every student', async () => {
    const { body } = await simulate({ configurationId: 1 }).expect(200);

    expect(body).toMatchObject({
      configurationId: 1,
      configurationName: 'Configuration par défaut',
      algorithm: 'gale-shapley',
    });
    const { statistics, results } = body;
    expect(results).toHaveLength(3);
    expect(statistics.studentCount).toBe(3);
    expect(
      statistics.assignedCount +
        statistics.eliminatedCount +
        statistics.unassignedCount,
    ).toBe(3);
    expect(
      statistics.wishRankCounts.reduce((a: number, b: number) => a + b, 0),
    ).toBe(statistics.assignedCount);
    expect(statistics.blockingPairs).toBe(0);
  });

  it('returns the rounds and the path of each student', async () => {
    const { body } = await simulate({ configurationId: 1 }).expect(200);

    expect(body.rounds.length).toBeGreaterThan(0);
    expect(body.rounds[0].round).toBe(1);
    expect(body.rounds.at(-1).freeAfter).toBe(0);
    for (const outcome of body.results) {
      expect(Array.isArray(outcome.steps)).toBe(true);
      if (outcome.eliminated) expect(outcome.steps).toEqual([]);
    }
  });

  it('runs the min-cost algorithm, which has no rounds', async () => {
    const id = await createGpaConfiguration('min-cost');
    const { body } = await simulate({ configurationId: id }).expect(200);

    expect(body.algorithm).toBe('min-cost');
    expect(body.rounds).toEqual([]);
    expect(
      body.statistics.assignedCount + body.statistics.unassignedCount,
    ).toBe(3);
  });

  it('replaces the algorithm for one run, without changing the configuration', async () => {
    const id = await createGpaConfiguration();
    const chosen = await simulate({
      configurationId: id,
      algorithm: 'min-cost',
    }).expect(200);
    expect(chosen.body.algorithm).toBe('min-cost');
    expect(chosen.body.rounds).toEqual([]);

    const next = await simulate({ configurationId: id }).expect(200);
    expect(next.body.algorithm).toBe('gale-shapley');
  });

  it('answers 400 for an unknown algorithm', async () => {
    const response = await simulate({
      configurationId: 1,
      algorithm: 'inconnu',
    }).expect(400);
    expect(response.body.errors).toEqual([
      {
        field: 'algorithm',
        message:
          'Choisissez un algorithme disponible : gale-shapley, min-cost.',
      },
    ]);
  });

  it('gives a different result once a criterion is changed', async () => {
    const id = await createGpaConfiguration();
    const before = await simulate({ configurationId: id }).expect(200);
    expect(before.body.statistics.eliminatedCount).toBe(0);

    // A GPA is at most 4: this threshold eliminates everyone.
    await testApp.dataSource
      .getRepository(Criterion)
      .update(
        { configurationId: id, attributeKey: 'gpa' },
        { thresholdType: 'minimum', thresholdValue: 5 },
      );
    const after = await simulate({ configurationId: id }).expect(200);

    expect(after.body.statistics).toMatchObject({
      eliminatedCount: 3,
      assignedCount: 0,
      wishRankCounts: [0, 0, 0, 0, 0],
    });
  });

  it('refuses to compute when a student has no value for a criterion', async () => {
    const id = await createGpaConfiguration();
    // Inserted directly: no student has a value for it.
    await testApp.dataSource.getRepository(Attribute).insert({
      key: 'motivation',
      name: 'Lettre de motivation',
      type: 'integer',
      generation: { min: 0, max: 20 },
    });
    await testApp.dataSource.getRepository(Criterion).insert({
      configurationId: id,
      attributeKey: 'motivation',
      weight: 1,
      divisor: 20,
      thresholdType: null,
      thresholdValue: null,
      tieBreakRank: 2,
    });

    const response = await simulate({ configurationId: id }).expect(422);

    expect(response.body.message).toBe(
      'Étudiant 1 : valeur manquante pour « motivation ». Générez cet attribut avant de lancer le calcul.',
    );
  });

  it('answers 404 for an unknown configuration and 400 for an invalid body', async () => {
    await simulate({ configurationId: 999 }).expect(404);
    const response = await simulate({ configurationId: 'abc' }).expect(400);
    expect(response.body.errors).toEqual([
      {
        field: 'configurationId',
        message: "Indiquez l'identifiant d'une configuration, par exemple 1.",
      },
    ]);
  });
});
