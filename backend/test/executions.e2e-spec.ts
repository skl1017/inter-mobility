import request from 'supertest';
import { ADMIN_EMAIL, studentEmail } from '../src/database/seed/seed.js';
import { Execution } from '../src/assignments/execution.entity.js';
import { Destination } from '../src/destinations/destination.entity.js';
import { Attribute } from '../src/rules/attribute.entity.js';
import { Configuration } from '../src/rules/configuration.entity.js';
import { Criterion } from '../src/rules/criterion.entity.js';
import { login, startTestApp, TestApp } from './app.js';
import { TEST_PASSWORDS } from './database.js';

describe('Executions API (e2e)', () => {
  let testApp: TestApp;
  let admin: string;
  const http = () => request(testApp.app.getHttpServer());
  const post = (path: string, body?: object) =>
    http().post(path).set('Cookie', admin).send(body);
  const get = (path: string) => http().get(path).set('Cookie', admin);
  const executions = () => testApp.dataSource.getRepository(Execution);

  // A configuration with one criterion on the GPA, without threshold.
  async function createGpaConfiguration(): Promise<number> {
    const { id } = await testApp.dataSource
      .getRepository(Configuration)
      .save({ name: 'GPA seul', algorithm: 'gale-shapley' });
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

  it('requires an admin session on every route', async () => {
    const student = await login(
      testApp.app,
      studentEmail(1),
      TEST_PASSWORDS.student,
    );
    const calls = [
      () => http().get('/api/executions'),
      () => http().post('/api/executions').send({ configurationId: 1 }),
      () => http().get('/api/executions/1'),
      () => http().post('/api/executions/1/replay'),
    ];
    for (const call of calls) {
      await call().expect(401);
      await call().set('Cookie', student).expect(403);
    }
  });

  it('saves a run with its parameters, and reads it back unchanged', async () => {
    const configurationId = await createGpaConfiguration();
    const { body: created } = await post('/api/executions', {
      configurationId,
      algorithm: 'min-cost',
    }).expect(201);

    expect(created).toMatchObject({
      configurationId,
      configurationName: 'GPA seul',
      algorithm: 'min-cost',
      parameters: {
        name: 'GPA seul',
        algorithm: 'min-cost',
        criteria: [{ attribute: 'gpa', weight: 1, divisor: 4 }],
        tieBreakOrder: ['gpa'],
      },
    });
    expect(created.results).toHaveLength(3);
    const { input } = await executions().findOneByOrFail({ id: created.id });
    expect(input.seeds).toMatchObject({ gpa: 42, wishes: 42 });

    const { body: read } = await get(`/api/executions/${created.id}`).expect(
      200,
    );
    expect(read).toEqual(created);
  });

  it('gives the same result as a simulation, which saves nothing', async () => {
    const before = await executions().count();
    const { body: simulation } = await post('/api/simulations', {
      configurationId: 1,
    }).expect(200);
    expect(await executions().count()).toBe(before);

    const { body: execution } = await post('/api/executions', {
      configurationId: 1,
    }).expect(201);
    expect(execution).toMatchObject(simulation);
  });

  it('lists the executions, most recent first, without their results', async () => {
    const { body: first } = await post('/api/executions', {
      configurationId: 1,
    }).expect(201);
    const { body: second } = await post('/api/executions', {
      configurationId: 1,
    }).expect(201);

    const { body } = await get('/api/executions').expect(200);

    expect(body.slice(0, 2).map(({ id }: { id: number }) => id)).toEqual([
      second.id,
      first.id,
    ]);
    expect(body[0]).toEqual({
      id: second.id,
      configurationId: 1,
      configurationName: 'Configuration par défaut',
      algorithm: 'gale-shapley',
      createdAt: second.createdAt,
      statistics: second.statistics,
    });
  });

  it('replays identically after the data and the rules have changed', async () => {
    const configurationId = await createGpaConfiguration();
    const { body: saved } = await post('/api/executions', {
      configurationId,
    }).expect(201);

    // Everything the run was computed from changes, then the configuration
    // itself disappears.
    await post('/api/generation/regenerate', {
      seed: 7,
      targets: 'all',
    }).expect(200);
    await testApp.dataSource
      .getRepository(Destination)
      .update({ id: saved.results[0].destinationId }, { seats: 1 });
    await testApp.dataSource
      .getRepository(Criterion)
      .update(
        { configurationId },
        { thresholdType: 'minimum', thresholdValue: 5 },
      );
    const { body: now } = await post('/api/simulations', {
      configurationId,
    }).expect(200);
    expect(now.statistics).not.toEqual(saved.statistics);
    await testApp.dataSource
      .getRepository(Configuration)
      .delete({ id: configurationId });

    const count = await executions().count();
    const { body } = await post(`/api/executions/${saved.id}/replay`).expect(
      200,
    );

    expect(body).toEqual({
      executionId: saved.id,
      identical: true,
      differences: 0,
    });
    // The replay saved nothing, and the execution did not change.
    expect(await executions().count()).toBe(count);
    const { body: read } = await get(`/api/executions/${saved.id}`).expect(200);
    expect(read).toEqual({ ...saved, configurationId: null });
  });

  it('reports a saved result that does not match its data', async () => {
    const { body: saved } = await post('/api/executions', {
      configurationId: 1,
    }).expect(201);
    const [first, ...others] = saved.results;
    await executions().update(
      { id: saved.id },
      { results: [{ ...first, score: 99 }, ...others] },
    );

    const { body } = await post(`/api/executions/${saved.id}/replay`).expect(
      200,
    );
    expect(body).toMatchObject({ identical: false, differences: 1 });
  });

  it('saves nothing when a student has no value for a criterion', async () => {
    const configurationId = await createGpaConfiguration();
    // Inserted directly: no student has a value for it.
    await testApp.dataSource.getRepository(Attribute).insert({
      key: 'motivation',
      name: 'Lettre de motivation',
      type: 'integer',
      generation: { min: 0, max: 20 },
    });
    await testApp.dataSource.getRepository(Criterion).insert({
      configurationId,
      attributeKey: 'motivation',
      weight: 1,
      divisor: 20,
      thresholdType: null,
      thresholdValue: null,
      tieBreakRank: 2,
    });
    const before = await executions().count();

    await post('/api/executions', { configurationId }).expect(422);

    expect(await executions().count()).toBe(before);
  });

  it('answers 404 for unknown ids and 400 for an invalid body', async () => {
    await get('/api/executions/999').expect(404);
    await post('/api/executions/999/replay').expect(404);
    await post('/api/executions', { configurationId: 999 }).expect(404);
    await post('/api/executions', { configurationId: 'abc' }).expect(400);
  });
});
