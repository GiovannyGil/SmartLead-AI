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
  ConnectorInfo,
  SearchDto,
  SearchExecutionDto,
} from '@smartlead/shared-types';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { Roles } from '../../common/decorators/roles.decorator';
import { SearchesService } from './searches.service';
import {
  CreateSearchDto,
  SearchListQueryDto,
  UpdateSearchDto,
} from './dto/search.dto';

@ApiTags('searches')
@Controller('searches')
export class SearchesController {
  constructor(private readonly searchesService: SearchesService) {}

  @Get('connectors')
  @ApiOperation({ summary: 'Lista conectores de recolección y su disponibilidad' })
  connectors(): Promise<ConnectorInfo[]> {
    return this.searchesService.connectors();
  }

  @Get('executions/:id')
  getExecution(@Param('id') id: string): Promise<SearchExecutionDto> {
    return this.searchesService.getExecution(id);
  }

  @Post('executions/:id/cancel')
  @Roles('ADMIN', 'ANALYST')
  cancelExecution(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
  ): Promise<SearchExecutionDto> {
    return this.searchesService.cancelExecution(user.id, id);
  }

  @Get()
  list(@Query() query: SearchListQueryDto): Promise<SearchDto[]> {
    return this.searchesService.list(query.q, query.savedOnly === 'true');
  }

  @Post()
  @Roles('ADMIN', 'ANALYST')
  create(
    @CurrentUser() user: AuthUser,
    @Body() dto: CreateSearchDto,
  ): Promise<SearchDto> {
    return this.searchesService.create(user.id, dto);
  }

  @Get(':id')
  getById(@Param('id') id: string): Promise<SearchDto> {
    return this.searchesService.getById(id);
  }

  @Patch(':id')
  @Roles('ADMIN', 'ANALYST')
  update(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Body() dto: UpdateSearchDto,
  ): Promise<SearchDto> {
    return this.searchesService.update(user.id, id, dto);
  }

  @Delete(':id')
  @Roles('ADMIN', 'ANALYST')
  remove(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
  ): Promise<{ ok: true }> {
    return this.searchesService.remove(user.id, id);
  }

  @Post(':id/execute')
  @Roles('ADMIN', 'ANALYST')
  @ApiOperation({ summary: 'Ejecuta la búsqueda y encola el descubrimiento' })
  execute(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
  ): Promise<SearchExecutionDto> {
    return this.searchesService.execute(user.id, id);
  }

  @Get(':id/executions')
  listExecutions(@Param('id') id: string): Promise<SearchExecutionDto[]> {
    return this.searchesService.listExecutions(id);
  }
}
