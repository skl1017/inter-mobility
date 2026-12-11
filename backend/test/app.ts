import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import { DataSource } from 'typeorm';
import { createApp } from '../src/app.factory.js';
import { runMigrations } from '../src/database/data-source.js';
import { seedDatabase } from '../src/database/seed/seed.js';
import { startTestDatabase, TEST_PASSWORDS } from './database.js';

export const TEST_FRONTEND_URL = 'https://inter-mobility-frontend.vercel.app';

export interface TestApp {
  app: INestApplication<App>;
  dataSource: DataSource;
  stop: () => Promise<void>;
}

// Starts the application as deployed on Vercel (migrations applied
// beforehand, CORS for the frontend) on an empty PGlite database, seeded with
// a few students (accounts etudiant1 to etudiant3) and the admin account.
export async function startTestApp(): Promise<TestApp> {
  const database = await startTestDatabase();
  process.env.DATABASE_URL = database.url;
  process.env.DATABASE_URL_POOLED = database.url;
  process.env.DATABASE_URL_UNPOOLED = database.url;
  process.env.FRONTEND_URL = TEST_FRONTEND_URL;
  await runMigrations(database.url);

  const previousVercel = process.env.VERCEL;
  process.env.VERCEL = '1';
  const app = (await createApp()) as INestApplication<App>;

  const dataSource = app.get(DataSource);
  await seedDatabase(dataSource, {
    passwords: TEST_PASSWORDS,
    studentCount: 3,
  });

  return {
    app,
    dataSource,
    stop: async () => {
      await app.close();
      await database.stop();
      if (previousVercel === undefined) {
        delete process.env.VERCEL;
      } else {
        process.env.VERCEL = previousVercel;
      }
    },
  };
}

// Logs in and returns the session cookie, ready for a Cookie header.
export async function login(
  app: INestApplication<App>,
  email: string,
  password: string,
): Promise<string> {
  const response = await request(app.getHttpServer())
    .post('/api/auth/login')
    .send({ email, password })
    .expect(200);
  const setCookie = response.get('Set-Cookie') ?? [];
  return setCookie[0].split(';')[0];
}
