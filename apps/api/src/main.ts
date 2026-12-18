import 'reflect-metadata';
import { Logger } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import cookieParser from 'cookie-parser';
import { mkdirSync } from 'node:fs';
import path from 'node:path';
import { AppModule } from './app.module';

async function bootstrap(): Promise<void> {
  mkdirSync(path.join(process.cwd(), 'uploads'), { recursive: true });

  const app = await NestFactory.create(AppModule, { rawBody: true });
  app.use(cookieParser());
  app.setGlobalPrefix('api/v1');

  const webUrl = (process.env.WEB_URL || 'http://localhost:3000').replace(/\/$/, '');
  const allowedOrigins = Array.from(
    new Set([webUrl, 'http://localhost:3000', 'http://127.0.0.1:3000'].filter(Boolean)),
  );
  app.enableCors({
    origin: allowedOrigins,
    credentials: true,
    methods: ['GET', 'POST', 'PATCH', 'PUT', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization', 'Idempotency-Key', 'X-Config-Token', 'X-Cart-Token', 'X-Order-Token', 'Stripe-Signature'],
  });
  app.enableShutdownHooks();

  // API_PORT / API_HOST are dedicated names so a host-provided PORT variable cannot collide.
  const port = Number(process.env.API_PORT || 4000);
  const host = process.env.API_HOST || '127.0.0.1';
  await app.listen(port, host);
  Logger.log(`ATELIER ZERO API ready at http://${host}:${port}/api/v1`, 'Bootstrap');
}

void bootstrap();
