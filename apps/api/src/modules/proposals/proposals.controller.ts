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
  PaginatedResponse,
  ProposalSummary,
} from '@smartlead/shared-types';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { Roles } from '../../common/decorators/roles.decorator';
import { ProposalsService } from './proposals.service';
import {
  CreateProposalDto,
  GenerateProposalDto,
  ProposalListQueryDto,
  UpdateProposalDto,
} from './dto/proposal.dto';

@ApiTags('proposals')
@Controller('proposals')
export class ProposalsController {
  constructor(private readonly proposals: ProposalsService) {}

  @Get()
  list(
    @Query() query: ProposalListQueryDto,
  ): Promise<PaginatedResponse<ProposalSummary>> {
    return this.proposals.list(query);
  }

  @Post()
  @Roles('ADMIN', 'ANALYST')
  create(
    @CurrentUser() user: AuthUser,
    @Body() dto: CreateProposalDto,
  ): Promise<ProposalSummary> {
    return this.proposals.create(user.id, dto);
  }

  @Post('generate')
  @Roles('ADMIN', 'ANALYST')
  @ApiOperation({ summary: 'Genera un borrador de propuesta personalizada' })
  generate(
    @CurrentUser() user: AuthUser,
    @Body() dto: GenerateProposalDto,
  ): Promise<ProposalSummary> {
    return this.proposals.generate(user.id, dto);
  }

  @Get(':id')
  getById(@Param('id') id: string): Promise<ProposalSummary> {
    return this.proposals.getById(id);
  }

  @Patch(':id')
  @Roles('ADMIN', 'ANALYST')
  update(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Body() dto: UpdateProposalDto,
  ): Promise<ProposalSummary> {
    return this.proposals.update(user.id, id, dto);
  }

  @Delete(':id')
  @Roles('ADMIN', 'ANALYST')
  remove(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
  ): Promise<{ ok: true }> {
    return this.proposals.remove(user.id, id);
  }
}

@ApiTags('proposals')
@Controller('businesses')
export class BusinessProposalsController {
  constructor(private readonly proposals: ProposalsService) {}

  @Get(':id/proposals')
  listByBusiness(@Param('id') id: string): Promise<ProposalSummary[]> {
    return this.proposals.listByBusiness(id);
  }
}
