import { Logger } from '@nestjs/common';
import { getDrizzleToken } from '@nestjs/drizzle';
import { Test, TestingModule } from '@nestjs/testing';
import { HealthService } from './health.service';

describe('HealthService', () => {
  let service: HealthService;
  let fakeDb: { execute: jest.Mock };
  let logError: jest.SpyInstance;

  beforeEach(async () => {
    // A fake db: it has the one method the service needs and no connection.
    fakeDb = { execute: jest.fn() };
    // Records calls to Logger.error instead of printing them.
    logError = jest.spyOn(Logger.prototype, 'error').mockImplementation();

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        HealthService,
        { provide: getDrizzleToken(), useValue: fakeDb },
      ],
    }).compile();

    service = module.get<HealthService>(HealthService);
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  describe('health', () => {
    it('should return an ok status', () => {
      expect(service.getHealth()).toStrictEqual({ status: 'ok' });
    });
  });

  describe('readiness', () => {
    it('Scenario 1 (database reachable): returns ok after one query', async () => {
      fakeDb.execute.mockResolvedValue({ rows: [{ ok: 1 }] });

      await expect(service.getReadiness()).resolves.toStrictEqual({
        status: 'ok',
      });
      expect(fakeDb.execute).toHaveBeenCalledTimes(1);
      expect(logError).not.toHaveBeenCalled();
    });

    it('Scenario 2 (database unreachable): returns error and logs the code from the cause', async () => {
      // The shape Drizzle gives us: a generic message, with the driver's error
      // (empty message, useful code) in `cause`.
      const cause = Object.assign(new Error(''), { code: 'ECONNREFUSED' });
      fakeDb.execute.mockRejectedValue(
        new Error('Failed query: select 1', { cause }),
      );

      await expect(service.getReadiness()).resolves.toStrictEqual({
        status: 'error',
      });
      expect(JSON.stringify(logError.mock.calls)).toContain('ECONNREFUSED');
    });

    it('Scenario 2 (database unreachable): still returns error and logs the message when there is no cause', async () => {
      fakeDb.execute.mockRejectedValue(new Error('something else broke'));

      await expect(service.getReadiness()).resolves.toStrictEqual({
        status: 'error',
      });
      expect(JSON.stringify(logError.mock.calls)).toContain(
        'something else broke',
      );
    });

    it('Scenario 2 (database unreachable): logs the message from the cause when it has no code', async () => {
      const cause = new Error('Connection terminated unexpectedly');
      fakeDb.execute.mockRejectedValue(
        new Error('Failed query: select 1', { cause }),
      );

      await expect(service.getReadiness()).resolves.toStrictEqual({
        status: 'error',
      });
      expect(JSON.stringify(logError.mock.calls)).toContain(
        'Connection terminated unexpectedly',
      );
    });

    it('Scenario 2 (database unreachable): logs a thrown value that is not an Error', async () => {
      fakeDb.execute.mockRejectedValue('plain text failure');

      await expect(service.getReadiness()).resolves.toStrictEqual({
        status: 'error',
      });
      expect(JSON.stringify(logError.mock.calls)).toContain(
        'plain text failure',
      );
    });
  });
});
