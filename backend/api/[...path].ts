import { attachDatabasePool } from '@vercel/functions';
import type { VercelRequest, VercelResponse } from '@vercel/node';
import { DataSource } from 'typeorm';
import { PostgresDriver } from 'typeorm/driver/postgres/PostgresDriver.js';
import { createApp } from '../src/app.factory.js';

let appPromise: ReturnType<typeof bootstrap> | undefined;

async function bootstrap() {
  const app = await createApp();
  const driver = app.get(DataSource).driver;

  if (!(driver instanceof PostgresDriver)) {
    throw new Error('The Vercel API requires the PostgreSQL TypeORM driver.');
  }

  attachDatabasePool(driver.master);

  return app.getHttpAdapter().getInstance();
}

function getExpressApp(): ReturnType<typeof bootstrap> {
  if (!appPromise) {
    appPromise = bootstrap().catch((error: unknown) => {
      appPromise = undefined;
      throw error;
    });
  }

  return appPromise;
}

export default async function handler(
  request: VercelRequest,
  response: VercelResponse,
): Promise<void> {
  const expressApp = await getExpressApp();
  expressApp(request, response);
}
