import { Controller, Get } from '@nestjs/common';
import type { HealthResponse } from '@salonhub/shared';

@Controller('health')
export class HealthController {
  @Get()
  public check(): HealthResponse {
    return { status: 'ok', service: 'api', timestamp: new Date().toISOString() };
  }
}
