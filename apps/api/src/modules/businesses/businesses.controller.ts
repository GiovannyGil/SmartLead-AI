import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import type {
  AuthUser,
  BusinessDetail,
  BusinessListResponse,
  BusinessSummary,
} from '@smartlead/shared-types';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { Roles } from '../../common/decorators/roles.decorator';
import { BusinessesService } from './businesses.service';
import {
  BusinessListQueryDto,
  CreateBusinessDto,
  MergeBusinessDto,
  BusinessLocationInputDto,
  BusinessSourceInputDto,
  UpdateBusinessDto,
  UpdateBusinessStatusDto,
} from './dto/business.dto';

@ApiTags('businesses')
@Controller('businesses')
export class BusinessesController {
  constructor(private readonly businessesService: BusinessesService) {}

  @Get()
  @ApiOperation({ summary: 'Lista y filtra negocios con paginación y ordenamiento' })
  list(@Query() query: BusinessListQueryDto): Promise<BusinessListResponse> {
    return this.businessesService.list(query);
  }

  @Post()
  @Roles('ADMIN', 'ANALYST')
  @ApiOperation({ summary: 'Registra un negocio manualmente con trazabilidad de fuente' })
  create(
    @CurrentUser() user: AuthUser,
    @Body() dto: CreateBusinessDto,
  ): Promise<BusinessDetail> {
    return this.businessesService.create(user.id, dto);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Ficha completa del negocio' })
  getById(@Param('id') id: string): Promise<BusinessDetail> {
    return this.businessesService.getById(id);
  }

  @Patch(':id')
  @Roles('ADMIN', 'ANALYST')
  update(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Body() dto: UpdateBusinessDto,
  ): Promise<BusinessDetail> {
    return this.businessesService.update(user.id, id, dto);
  }

  @Patch(':id/status')
  @Roles('ADMIN', 'ANALYST')
  @ApiOperation({ summary: 'Cambia el estado comercial del prospecto' })
  updateStatus(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Body() dto: UpdateBusinessStatusDto,
  ): Promise<BusinessDetail> {
    return this.businessesService.updateStatus(user.id, id, dto.status);
  }

  @Delete(':id')
  @Roles('ADMIN')
  @ApiOperation({ summary: 'Elimina un negocio y sus datos asociados (solo ADMIN)' })
  remove(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
  ): Promise<{ ok: true }> {
    return this.businessesService.remove(user.id, id);
  }

  @Post(':id/locations')
  @Roles('ADMIN', 'ANALYST')
  addLocation(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Body() dto: BusinessLocationInputDto,
  ): Promise<BusinessDetail> {
    return this.businessesService.addLocation(user.id, id, dto);
  }

  @Patch(':id/locations/:locationId')
  @Roles('ADMIN', 'ANALYST')
  updateLocation(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Param('locationId') locationId: string,
    @Body() dto: BusinessLocationInputDto,
  ): Promise<BusinessDetail> {
    return this.businessesService.updateLocation(user.id, id, locationId, dto);
  }

  @Delete(':id/locations/:locationId')
  @Roles('ADMIN', 'ANALYST')
  removeLocation(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Param('locationId') locationId: string,
  ): Promise<BusinessDetail> {
    return this.businessesService.removeLocation(user.id, id, locationId);
  }

  @Post(':id/sources')
  @Roles('ADMIN', 'ANALYST')
  addSource(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Body() dto: BusinessSourceInputDto,
  ): Promise<BusinessDetail> {
    return this.businessesService.addSource(user.id, id, dto);
  }

  @Delete(':id/sources/:sourceId')
  @Roles('ADMIN', 'ANALYST')
  removeSource(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Param('sourceId') sourceId: string,
  ): Promise<BusinessDetail> {
    return this.businessesService.removeSource(user.id, id, sourceId);
  }

  @Get(':id/duplicates')
  @ApiOperation({ summary: 'Lista posibles duplicados asociados' })
  duplicates(@Param('id') id: string): Promise<BusinessSummary[]> {
    return this.businessesService.listDuplicates(id);
  }

  @Post(':id/merge')
  @Roles('ADMIN', 'ANALYST')
  @ApiOperation({ summary: 'Fusiona manualmente un duplicado en otro negocio' })
  merge(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Body() dto: MergeBusinessDto,
  ): Promise<BusinessDetail> {
    return this.businessesService.merge(user.id, id, dto.targetBusinessId);
  }
}
