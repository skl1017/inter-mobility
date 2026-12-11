import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { App } from 'supertest/types.js';
import { DataSource } from 'typeorm';
import { AppModule } from '../src/app.module.js';
import { seedDatabase } from '../src/database/seed/seed.js';
import { startTestDatabase, TEST_PASSWORDS } from './database.js';

export interface TestApp {
  app: INestApplication<App>;
  dataSource: DataSource;
  stop: () => Promise<void>;
}

// Starts the whole application on an empty PGlite database, seeded with a
// few students (accounts etudiant1 to etudiant3) and the admin account.
export async function startTestApp(): Promise<TestApp> {
  const database = await startTestDatabase();
  process.env.DATABASE_URL = database.url;
  process.env.DATABASE_URL_POOLED = database.url;
  process.env.DATABASE_URL_UNPOOLED = database.url;

  const moduleFixture = await Test.createTestingModule({
    imports: [AppModule],
  }).compile();
  const app = moduleFixture.createNestApplication<INestApplication<App>>();
  await app.init();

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
