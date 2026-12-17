import { Logger } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { getDrizzleToken } from '@nestjs/drizzle';
import { sql } from 'drizzle-orm';
import type { NodePgDatabase } from 'drizzle-orm/node-postgres';
import { AppModule } from '../app.module';

// Boots the API's modules without the HTTP server, runs `select 1` through
// Drizzle, prints the result and exits. Run with: npm run db:check -w apps/api
async function main(): Promise<void> {
  const logger = new Logger('DbCheck');
  const app = await NestFactory.createApplicationContext(AppModule, {
    logger: ['error', 'warn', 'log'],
  });
  try {
    const db = app.get<NodePgDatabase>(getDrizzleToken());
    const result = await db.execute(sql`select 1 as ok`);
    logger.log(`Database connection OK: ${JSON.stringify(result.rows)}`);
  } catch (error) {
    // Drizzle wraps the driver's error; the real reason is in `cause`. A refused
    // connection is an AggregateError with an empty message but a `code`.
    const cause = error instanceof Error ? error.cause : undefined;
    const code =
      cause instanceof Error && 'code' in cause ? String(cause.code) : '';
    const reason =
      code ||
      (cause instanceof Error && cause.message) ||
      (error instanceof Error ? error.message : String(error));
    logger.error(`Database connection FAILED: ${reason}`);
    process.exitCode = 1;
  } finally {
    await app.close();
  }
}

void main();
