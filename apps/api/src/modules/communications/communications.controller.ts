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
  CommunicationDto,
  PaginatedResponse,
} from '@smartlead/shared-types';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { Roles } from '../../common/decorators/roles.decorator';
import { CommunicationsService } from './communications.service';
import {
  CommunicationInputDto,
  CommunicationListQueryDto,
  UpdateCommunicationDto,
} from './dto/communication.dto';

@ApiTags('communications')
@Controller('communications')
export class CommunicationsController {
  constructor(private readonly communications: CommunicationsService) {}

  @Get()
  @ApiOperation({ summary: 'Lista el historial de comunicaciones con filtros' })
  list(
    @Query() query: CommunicationListQueryDto,
  ): Promise<PaginatedResponse<CommunicationDto>> {
    return this.communications.list(query);
  }

  @Post()
  @Roles('ADMIN', 'ANALYST')
  @ApiOperation({ summary: 'Registra una comunicación y valida exclusiones' })
  create(
    @CurrentUser() user: AuthUser,
    @Body() dto: CommunicationInputDto,
  ): Promise<CommunicationDto> {
    return this.communications.create(user.id, dto);
  }

  @Get(':id')
  getById(@Param('id') id: string): Promise<CommunicationDto> {
    return this.communications.getById(id);
  }

  @Patch(':id')
  @Roles('ADMIN', 'ANALYST')
  update(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Body() dto: UpdateCommunicationDto,
  ): Promise<CommunicationDto> {
    return this.communications.update(user.id, id, dto);
  }

  @Delete(':id')
  @Roles('ADMIN', 'ANALYST')
  remove(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
  ): Promise<{ ok: true }> {
    return this.communications.remove(user.id, id);
  }
}
