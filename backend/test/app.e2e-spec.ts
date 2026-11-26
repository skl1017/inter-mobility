import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { App } from 'supertest/types.js';
import { AppModule } from './../src/app.module.js';
import { startTestDatabase, TestDatabase } from './database.js';

describe('AppController (e2e)', () => {
  let database: TestDatabase;
  let app: INestApplication<App>;

  beforeAll(async () => {
    database = await startTestDatabase();
    process.env.DATABASE_URL = database.url;
    process.env.DATABASE_URL_POOLED = database.url;
    process.env.DATABASE_URL_UNPOOLED = database.url;

    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    await app.init();
  });

  afterAll(async () => {
    await app.close();
    await database.stop();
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
