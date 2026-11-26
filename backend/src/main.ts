import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module.js';
import { configureApp } from './app.factory.js';
import { attachDatabasePool } from '@vercel/functions';
import { DataSource } from 'typeorm';
import { PostgresDriver } from 'typeorm/driver/postgres/PostgresDriver.js';

const backendDirectory = resolve(import.meta.dirname, '..');
const projectDirectory = resolve(backendDirectory, '..');

for (const envFile of [
  resolve(projectDirectory, '.env.local'),
  resolve(projectDirectory, '.env'),
  resolve(backendDirectory, '.env'),
]) {
  if (existsSync(envFile)) {
    process.loadEnvFile(envFile);
  }
}

const app = await NestFactory.create(AppModule);
configureApp(app);

if (process.env.VERCEL !== '1') {
  await app.listen(process.env.PORT ?? 3000);
} else {
  await app.init();
}

if (process.env.VERCEL === '1') {
  await app.init();
  const driver = app.get(DataSource).driver;
  if (driver instanceof PostgresDriver) {
    attachDatabasePool(driver.master);
  }
} else {
  await app.listen(process.env.PORT ?? 3000);
}

export default app.getHttpAdapter().getInstance();
