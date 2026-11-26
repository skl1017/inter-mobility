import type { INestApplication } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module.js';

export async function createApp(): Promise<INestApplication> {
  const app = await NestFactory.create(AppModule);
  const frontendUrl = process.env.FRONTEND_URL;

  if (frontendUrl) {
    app.enableCors({ origin: frontendUrl });
  }

  await app.init();
  return app;
}

export function configureApp(app: INestApplication) {
  app.enableCors();
}
