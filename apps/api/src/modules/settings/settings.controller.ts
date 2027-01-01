import { Body, Controller, Get, Patch } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import type {
  AppSettingsResponse,
  AuthUser,
  ScoringWeights,
} from '@smartlead/shared-types';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { Roles } from '../../common/decorators/roles.decorator';
import { AuditService } from '../../common/services/audit.service';
import { SettingsService } from './settings.service';
import {
  UpdateProviderFlagsDto,
  UpdateScoringWeightsDto,
} from './dto/settings.dto';

@ApiTags('settings')
@Controller('settings')
export class SettingsController {
  constructor(
    private readonly settings: SettingsService,
    private readonly audit: AuditService,
  ) {}

  @Get()
  @ApiOperation({ summary: 'Configuración efectiva de scoring, proveedores y app' })
  getSettings(): Promise<AppSettingsResponse> {
    return this.settings.getSettings();
  }

  @Patch('scoring')
  @Roles('ADMIN')
  async updateScoring(
    @CurrentUser() user: AuthUser,
    @Body() dto: UpdateScoringWeightsDto,
  ): Promise<ScoringWeights> {
    const result = await this.settings.updateScoring(dto);
    await this.audit.log(user.id, 'settings.scoring_updated', 'AppSetting', 'scoring.weights', {
      weights: result,
    });
    return result;
  }

  @Patch('providers')
  @Roles('ADMIN')
  async updateProviders(
    @CurrentUser() user: AuthUser,
    @Body() dto: UpdateProviderFlagsDto,
  ): Promise<{ providers: Record<string, boolean> }> {
    const result = await this.settings.updateProviders(dto.providers);
    await this.audit.log(user.id, 'settings.providers_updated', 'AppSetting', 'providers.enabled', {
      providers: result,
    });
    return { providers: result };
  }
}
