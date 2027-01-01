import { Controller, Get } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import type { DashboardOverview } from '@smartlead/shared-types';
import { DashboardService } from './dashboard.service';

@ApiTags('dashboard')
@Controller('dashboard')
export class DashboardController {
  constructor(private readonly dashboard: DashboardService) {}

  @Get('overview')
  @ApiOperation({ summary: 'Métricas reales y actividad de los últimos 7 días' })
  overview(): Promise<DashboardOverview> {
    return this.dashboard.getOverview();
  }
}
