import { Logger } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { getDrizzleToken } from '@nestjs/drizzle';
import { sql } from 'drizzle-orm';
import type { NodePgDatabase } from 'drizzle-orm/node-postgres';
import { AppModule } from '../app.module';

// Proves the API can query Postgres through Drizzle, then exits.
// Run with: npm run db:check -w apps/api (Postgres must be running:
// `docker compose up -d --wait` from the repo root).
//
// How it runs: the `db:check` script is `nest start --entryFile db/db-check`.
// `nest start` compiles src/ into dist/ as usual, and `--entryFile` makes it run
// dist/db/db-check.js instead of dist/main.js.
//
// This is a script rather than a query at app startup on purpose: the e2e tests
// start the whole AppModule, and CI has no Postgres, so a startup query would
// make every e2e test fail there (decision D21).
async function main(): Promise<void> {
  const logger = new Logger('DbCheck');

  // Builds every module in AppModule (config, Drizzle, health) but starts no
  // HTTP server: nothing listens on a port.
  const app = await NestFactory.createApplicationContext(AppModule, {
    logger: ['error', 'warn', 'log'],
  });
  try {
    // Takes the same `db` object a service would get with `@InjectDrizzle()`,
    // from Nest's container, by its injection token.
    const db = app.get<NodePgDatabase>(getDrizzleToken());

    // The first query: the lazy pool opens a connection now, runs the SQL and
    // returns the connection to the pool. Prints [{"ok":1}] on success.
    const result = await db.execute(sql`select 1 as ok`);
    logger.log(`Database connection OK: ${JSON.stringify(result.rows)}`);
  } catch (error) {
    // Drizzle wraps the driver's error ("Failed query: ..."); the real reason is
    // in `cause`. A refused connection (nothing listening at host:port, e.g.
    // Postgres stopped) is an AggregateError with an empty message but a
    // `code` of ECONNREFUSED.
    const cause = error instanceof Error ? error.cause : undefined;
    const code =
      cause instanceof Error && 'code' in cause ? String(cause.code) : '';
    const reason =
      code ||
      (cause instanceof Error && cause.message) ||
      (error instanceof Error ? error.message : String(error));
    logger.error(`Database connection FAILED: ${reason}`);
    // Non-zero exit code = failure, so scripts and CI can detect it.
    process.exitCode = 1;
  } finally {
    // Runs Nest's shutdown hooks; @nestjs/drizzle's hook calls pool.end(), which
    // closes the open connection. Without this the script would hang.
    await app.close();
  }
}

void main();
