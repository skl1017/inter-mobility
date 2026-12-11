import request from 'supertest';
import { ADMIN_EMAIL, studentEmail } from '../src/database/seed/seed.js';
import { login, startTestApp, TestApp } from './app.js';
import { TEST_PASSWORDS } from './database.js';

const newConfiguration = {
  name: 'Configuration 2027',
  algorithm: 'gale-shapley',
  criteria: [
    { attribute: 'gpa', weight: 0.6, divisor: 4 },
    {
      attribute: 'english_score',
      weight: 0.4,
      divisor: 990,
      threshold: { type: 'minimum', value: 500 },
    },
  ],
  tieBreakOrder: ['english_score', 'gpa'],
};

describe('Configurations API (e2e)', () => {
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

  describe('permissions', () => {
    it('requires a session', async () => {
      await http().get('/api/configurations').expect(401);
    });

    it('is closed to students, on every route', async () => {
      const student = await login(
        testApp.app,
        studentEmail(1),
        TEST_PASSWORDS.student,
      );
      await http()
        .get('/api/configurations')
        .set('Cookie', student)
        .expect(403);
      await http()
        .post('/api/configurations')
        .set('Cookie', student)
        .send(newConfiguration)
        .expect(403);
      await http()
        .patch('/api/configurations/1/criteria/gpa')
        .set('Cookie', student)
        .send({ weight: 1 })
        .expect(403);
    });
  });

  it('lists the default configuration from the seed, in API format', async () => {
    const response = await http()
      .get('/api/configurations')
      .set('Cookie', admin)
      .expect(200);

    expect(response.body).toEqual([
      {
        id: 1,
        name: 'Configuration par défaut',
        algorithm: 'gale-shapley',
        criteria: [
          { attribute: 'gpa', weight: 0.5, divisor: 4 },
          {
            attribute: 'english_score',
            weight: 0.3,
            divisor: 990,
            threshold: { type: 'minimum', value: 600 },
          },
          {
            attribute: 'absences',
            weight: -0.1,
            divisor: 20,
            threshold: { type: 'maximum', value: 10 },
          },
          { attribute: 'associative_life', weight: 0.2, divisor: 1 },
        ],
        tieBreakOrder: ['gpa', 'english_score', 'absences', 'associative_life'],
      },
    ]);
  });

  it('creates a configuration and reads it back', async () => {
    const created = await http()
      .post('/api/configurations')
      .set('Cookie', admin)
      .send(newConfiguration)
      .expect(201);

    expect(created.body).toEqual({
      id: expect.any(Number),
      ...newConfiguration,
    });
    const read = await http()
      .get(`/api/configurations/${created.body.id}`)
      .set('Cookie', admin)
      .expect(200);
    expect(read.body).toEqual(created.body);
  });

  it('refuses an unknown attribute, naming the criterion', async () => {
    const response = await http()
      .post('/api/configurations')
      .set('Cookie', admin)
      .send({
        ...newConfiguration,
        criteria: [
          newConfiguration.criteria[0],
          { attribute: 'langue', weight: 0.4, divisor: 1 },
        ],
        tieBreakOrder: ['gpa', 'langue'],
      })
      .expect(400);

    expect(response.body).toEqual({
      statusCode: 400,
      error: 'Bad Request',
      message: "La configuration n'est pas valide.",
      errors: [
        {
          field: 'criteria[1].attribute',
          message:
            "L'attribut « langue » n'existe pas. Créez-le d'abord, ou choisissez un attribut existant.",
        },
      ],
    });
  });

  it('replaces a whole configuration', async () => {
    const { body: created } = await http()
      .post('/api/configurations')
      .set('Cookie', admin)
      .send(newConfiguration)
      .expect(201);
    const replacement = {
      name: 'Sans anglais',
      algorithm: 'gale-shapley',
      criteria: [
        { attribute: 'gpa', weight: 0.7, divisor: 4 },
        { attribute: 'associative_life', weight: 0.3, divisor: 1 },
      ],
      tieBreakOrder: ['associative_life', 'gpa'],
    };

    const response = await http()
      .put(`/api/configurations/${created.id}`)
      .set('Cookie', admin)
      .send(replacement)
      .expect(200);

    expect(response.body).toEqual({ id: created.id, ...replacement });
  });

  it('changes one criterion and keeps the others', async () => {
    const { body: created } = await http()
      .post('/api/configurations')
      .set('Cookie', admin)
      .send(newConfiguration)
      .expect(201);

    const response = await http()
      .patch(`/api/configurations/${created.id}/criteria/english_score`)
      .set('Cookie', admin)
      .send({ weight: 0.8, threshold: null })
      .expect(200);

    expect(response.body.criteria).toEqual([
      newConfiguration.criteria[0],
      { attribute: 'english_score', weight: 0.8, divisor: 990 },
    ]);
    expect(response.body.tieBreakOrder).toEqual(newConfiguration.tieBreakOrder);
  });

  it('answers 404 for an unknown configuration or criterion', async () => {
    await http()
      .get('/api/configurations/999')
      .set('Cookie', admin)
      .expect(404);
    await http()
      .put('/api/configurations/999')
      .set('Cookie', admin)
      .send(newConfiguration)
      .expect(404);
    await http()
      .patch('/api/configurations/999/criteria/gpa')
      .set('Cookie', admin)
      .send({ weight: 1 })
      .expect(404);
    const response = await http()
      .patch('/api/configurations/1/criteria/motivation')
      .set('Cookie', admin)
      .send({ weight: 1 })
      .expect(404);
    expect(response.body.message).toBe(
      "L'attribut « motivation » n'est pas un critère de la configuration 1.",
    );
  });

  it('answers 400 for an identifier that is not a number', async () => {
    await http()
      .get('/api/configurations/abc')
      .set('Cookie', admin)
      .expect(400);
  });
});
