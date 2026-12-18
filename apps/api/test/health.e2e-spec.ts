import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication, Logger } from '@nestjs/common';
import { getDrizzleToken } from '@nestjs/drizzle';
import request from 'supertest';
import { App } from 'supertest/types';
import { AppModule } from '../src/app.module';

describe('HealthController (e2e)', () => {
  let app: INestApplication<App>;
  let fakeDb: { execute: jest.Mock };

  beforeEach(async () => {
    fakeDb = { execute: jest.fn() };
    // Keeps the expected failure logs out of the test output.
    jest.spyOn(Logger.prototype, 'error').mockImplementation();

    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    })
      // The whole real app, except that the db is our fake: no Postgres needed.
      .overrideProvider(getDrizzleToken())
      .useValue(fakeDb)
      .compile();

    app = moduleFixture.createNestApplication();
    await app.init();
  });

  it('/health (GET)', () => {
    return request(app.getHttpServer())
      .get('/health')
      .expect(200)
      .expect({ status: 'ok' });
  });

  it('Scenario 1 (database reachable): GET /health/ready returns 200', async () => {
    fakeDb.execute.mockResolvedValue({ rows: [{ ok: 1 }] });

    await request(app.getHttpServer())
      .get('/health/ready')
      .expect(200)
      .expect({ status: 'ok' });
  });

  it('Scenario 2 (database unreachable): GET /health/ready returns 503 without error details', async () => {
    const cause = new Error('connect ECONNREFUSED 127.0.0.1:5432');
    fakeDb.execute.mockRejectedValue(
      new Error('Failed query: select 1', { cause }),
    );

    // The body must be exactly this, so no driver text can leak into it.
    await request(app.getHttpServer())
      .get('/health/ready')
      .expect(503)
      .expect({ status: 'error' });
  });

  it('Scenario 3 (liveness unaffected by a database outage): GET /health returns 200 and never queries', async () => {
    fakeDb.execute.mockRejectedValue(new Error('Failed query: select 1'));

    await request(app.getHttpServer())
      .get('/health')
      .expect(200)
      .expect({ status: 'ok' });
    expect(fakeDb.execute).not.toHaveBeenCalled();
  });

  afterEach(async () => {
    await app.close();
    jest.restoreAllMocks();
  });
});
