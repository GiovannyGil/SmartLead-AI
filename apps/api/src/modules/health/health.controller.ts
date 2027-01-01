import { Controller, Get } from '@nestjs/common';
import { ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import type { SystemHealthResponse } from '@smartlead/shared-types';
import { Public } from '../../common/decorators/public.decorator';
import { HealthService } from './health.service';

@ApiTags('health')
@Public()
@Controller('health')
export class HealthController {
  constructor(private readonly healthService: HealthService) {}

  @Get()
  @ApiOperation({
    summary: 'Estado del API y de sus dependencias (BD, Redis, Ollama, worker)',
  })
  @ApiOkResponse({
    description:
      'Estado agregado. "degraded" indica que alguna dependencia no responde.',
  })
  getHealth(): Promise<SystemHealthResponse> {
    return this.healthService.getHealth();
  }
}
