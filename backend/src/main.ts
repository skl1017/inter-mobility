import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { createApp } from './app.factory.js';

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
  const app = await createApp();
  await app.listen(process.env.PORT ?? 3000);
}
await bootstrap();
