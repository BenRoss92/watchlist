import { Logger, ServiceUnavailableException } from '@nestjs/common';
import { getDrizzleToken } from '@nestjs/drizzle';
import { Test, TestingModule } from '@nestjs/testing';
import { HealthController } from './health.controller';
import { HealthService } from './health.service';

describe('HealthController', () => {
  let controller: HealthController;
  let fakeDb: { execute: jest.Mock };

  beforeEach(async () => {
    fakeDb = { execute: jest.fn() };
    // Keeps the expected failure logs out of the test output.
    jest.spyOn(Logger.prototype, 'error').mockImplementation();

    const module: TestingModule = await Test.createTestingModule({
      controllers: [HealthController],
      providers: [
        HealthService,
        { provide: getDrizzleToken(), useValue: fakeDb },
      ],
    }).compile();

    controller = module.get<HealthController>(HealthController);
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  describe('health', () => {
    it('should return an ok status', () => {
      expect(controller.getHealth()).toStrictEqual({ status: 'ok' });
    });
  });

  describe('readiness', () => {
    it('Scenario 1 (database reachable): returns the ok body', async () => {
      fakeDb.execute.mockResolvedValue({ rows: [{ ok: 1 }] });

      await expect(controller.getReadiness()).resolves.toStrictEqual({
        status: 'ok',
      });
    });

    it('Scenario 2 (database unreachable): throws a 503 with only the error status', async () => {
      fakeDb.execute.mockRejectedValue(new Error('Failed query: select 1'));

      const error: unknown = await controller
        .getReadiness()
        .catch((reason: unknown) => reason);

      expect(error).toBeInstanceOf(ServiceUnavailableException);
      const exception = error as ServiceUnavailableException;
      expect(exception.getStatus()).toBe(503);
      expect(exception.getResponse()).toStrictEqual({ status: 'error' });
    });
  });
});
