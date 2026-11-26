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

async function bootstrap() {
  console.log('[boot] creating app');
  const app = await NestFactory.create(AppModule);
  console.log('[boot] app created, listening');
  configureApp(app);
  await app.listen(process.env.PORT ?? 3000, '0.0.0.0');
  console.log('[boot] listening');
}
await bootstrap();
