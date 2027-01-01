import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
} from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import type {
  AuthUser,
  CampaignDetail,
  CampaignDto,
} from '@smartlead/shared-types';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { Roles } from '../../common/decorators/roles.decorator';
import { CampaignsService } from './campaigns.service';
import {
  AddCampaignBusinessesDto,
  CreateCampaignDto,
  UpdateCampaignDto,
} from './dto/campaign.dto';

@ApiTags('campaigns')
@Controller('campaigns')
export class CampaignsController {
  constructor(private readonly campaigns: CampaignsService) {}

  @Get()
  @ApiOperation({ summary: 'Lista campañas con estadísticas por estado comercial' })
  list(): Promise<CampaignDto[]> {
    return this.campaigns.list();
  }

  @Post()
  @Roles('ADMIN', 'ANALYST')
  create(
    @CurrentUser() user: AuthUser,
    @Body() dto: CreateCampaignDto,
  ): Promise<CampaignDetail> {
    return this.campaigns.create(user.id, dto);
  }

  @Get(':id')
  getById(@Param('id') id: string): Promise<CampaignDetail> {
    return this.campaigns.getById(id);
  }

  @Patch(':id')
  @Roles('ADMIN', 'ANALYST')
  update(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Body() dto: UpdateCampaignDto,
  ): Promise<CampaignDetail> {
    return this.campaigns.update(user.id, id, dto);
  }

  @Delete(':id')
  @Roles('ADMIN', 'ANALYST')
  remove(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
  ): Promise<{ ok: true }> {
    return this.campaigns.remove(user.id, id);
  }

  @Post(':id/businesses')
  @Roles('ADMIN', 'ANALYST')
  addBusinesses(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Body() dto: AddCampaignBusinessesDto,
  ): Promise<CampaignDetail> {
    return this.campaigns.addBusinesses(user.id, id, dto);
  }

  @Delete(':id/businesses/:businessId')
  @Roles('ADMIN', 'ANALYST')
  removeBusiness(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Param('businessId') businessId: string,
  ): Promise<CampaignDetail> {
    return this.campaigns.removeBusiness(user.id, id, businessId);
  }
}
