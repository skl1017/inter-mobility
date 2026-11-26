import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import { createApp } from './../src/app.factory.js';
import { runMigrations } from './../src/database/data-source.js';
import { startTestDatabase, TestDatabase } from './database.js';

describe('AppController (e2e)', () => {
  let database: TestDatabase;
  let app: INestApplication<App>;
  const previousVercel = process.env.VERCEL;

  beforeAll(async () => {
    database = await startTestDatabase();
    process.env.DATABASE_URL = database.url;
    process.env.DATABASE_URL_POOLED = database.url;
    process.env.DATABASE_URL_UNPOOLED = database.url;
    process.env.FRONTEND_URL = 'https://inter-mobility-frontend.vercel.app';
    await runMigrations(database.url);
    process.env.VERCEL = '1';
    app = await createApp();
  });

  afterAll(async () => {
    await app.close();
    await database.stop();
    if (previousVercel === undefined) {
      delete process.env.VERCEL;
    } else {
      process.env.VERCEL = previousVercel;
    }
  });

  it('/ (GET)', () => {
    return request(app.getHttpServer())
      .get('/')
      .expect(200)
      .expect('Hello World!');
  });

  it('/api/health (GET)', () => {
    return request(app.getHttpServer())
      .get('/api/health')
      .expect(200)
      .expect({ status: 'ok' });
  });

  it('allows requests from the configured frontend origin', () => {
    return request(app.getHttpServer())
      .get('/api/health')
      .set('Origin', 'https://inter-mobility-frontend.vercel.app')
      .expect(
        'Access-Control-Allow-Origin',
        'https://inter-mobility-frontend.vercel.app',
      )
      .expect(200);
  });

  it('/api/database/migrations (GET)', async () => {
    const response = await request(app.getHttpServer())
      .get('/api/database/migrations')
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
      ],
      count: 3,
    });
  });
});
