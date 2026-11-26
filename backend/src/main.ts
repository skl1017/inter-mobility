import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module.js';
import { configureApp } from './app.factory.js';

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

export default app.getHttpAdapter().getInstance();
