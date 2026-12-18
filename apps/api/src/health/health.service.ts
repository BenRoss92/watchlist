import { Injectable, Logger } from '@nestjs/common';
import { InjectDrizzle } from '@nestjs/drizzle';
import { sql } from 'drizzle-orm';
import { NodePgDatabase } from 'drizzle-orm/node-postgres';

@Injectable()
export class HealthService {
  private readonly logger = new Logger(HealthService.name);

  constructor(@InjectDrizzle() private readonly db: NodePgDatabase) {}

  getHealth(): { status: string } {
    return { status: 'ok' };
  }

  async getReadiness(): Promise<{ status: string }> {
    try {
      await this.db.execute(sql`select 1`);
      return { status: 'ok' };
    } catch (error) {
      this.logger.error(
        `Readiness check failed: ${this.getFailureReason(error)}`,
      );
      return { status: 'error' };
    }
  }

  // Drizzle wraps the driver's error, so the real reason is usually in `cause`.
  private getFailureReason(error: unknown): string {
    if (!(error instanceof Error)) {
      return String(error);
    }
    const { cause } = error;
    if (cause instanceof Error) {
      if ('code' in cause && typeof cause.code === 'string') {
        return cause.code;
      }
      if (cause.message) {
        return cause.message;
      }
    }
    return error.message;
  }
}
