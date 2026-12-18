import { Controller, Get, ServiceUnavailableException } from '@nestjs/common';
import { HealthService } from './health.service';

@Controller('health')
export class HealthController {
  constructor(private readonly healthService: HealthService) {}

  @Get()
  getHealth(): { status: string } {
    return this.healthService.getHealth();
  }

  @Get('ready')
  async getReadiness(): Promise<{ status: string }> {
    const readiness = await this.healthService.getReadiness();

    if (readiness.status === 'error') {
      throw new ServiceUnavailableException({ status: 'error' });
    }
    return readiness;
  }
}
