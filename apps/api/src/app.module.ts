import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { DrizzleModule } from '@nestjs/drizzle';
import { drizzle } from 'drizzle-orm/node-postgres';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { HealthModule } from './health/health.module';

@Module({
  imports: [
    // Configuration (environment variables).
    // - Reads a file called `.env` in the current working directory. npm scripts
    //   run with `-w apps/api` start in apps/api, so that is apps/api/.env.
    // - The file is optional: CI and Render have no .env file and set real
    //   environment variables instead (CI in .github/workflows/ci.yml, Render in
    //   its dashboard).
    // - Values are copied into `process.env` (Node's object of environment
    //   variables). A variable that is already set wins over the file.
    // - `isGlobal: true` lets any module inject ConfigService without importing
    //   ConfigModule itself.
    ConfigModule.forRoot({ isGlobal: true }),

    // Database: Drizzle on top of a node-postgres (`pg`) connection pool.
    // - `forRootAsync` (not `forRoot`) so the options come from a factory that
    //   Nest calls after ConfigModule has loaded .env; `inject` hands the
    //   factory a ConfigService.
    // - `getOrThrow` stops the app at startup with
    //   `Configuration key "DATABASE_URL" does not exist` if it is missing
    //   (fail fast). Locally the URL points at the Postgres in
    //   docker-compose.yml (localhost:5432); on Render it will be Supabase's.
    // - The module calls `drizzle({ connection })`, which creates one `pg` Pool
    //   per app instance (each dev server, each e2e test app, each Render
    //   instance), and registers the `db` object for injection with
    //   `@InjectDrizzle()` / `getDrizzleToken()`.
    // - The pool is lazy: creating it opens no connection. The first query
    //   borrows one (opening it if needed) and returns it to the pool after.
    //   That is why the e2e tests pass in CI with a fake DATABASE_URL: they
    //   never run a query on the real pool (GET /health/ready gets a fake db).
    // - Pool settings are pg's defaults for now: up to 10 connections, idle
    //   ones closed after 10s, and no acquisition timeout (a query waits
    //   forever for a free connection). The timeout is a planned follow-up.
    // - Shutdown: the module's `onApplicationShutdown` hook calls `pool.end()`.
    //   Nest runs that hook on `app.close()` (e2e tests, db:check). It runs on
    //   Ctrl+C / SIGTERM only if main.ts calls `app.enableShutdownHooks()`,
    //   which it does not yet (planned follow-up).
    DrizzleModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        drizzle,
        connection: config.getOrThrow<string>('DATABASE_URL'),
      }),
    }),
    HealthModule,
  ],
  controllers: [AppController],
  providers: [AppService],
})
export class AppModule {}
