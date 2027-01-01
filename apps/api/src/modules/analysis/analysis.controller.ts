import { Body, Controller, Get, Param, Post } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import type {
  AuthUser,
  BusinessAnalysisDto,
  DigitalPresenceDto,
  LeadScoreDto,
  OpportunityDto,
} from '@smartlead/shared-types';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { Roles } from '../../common/decorators/roles.decorator';
import { AnalysisService } from './analysis.service';
import { AnalyzeBusinessDto } from './analysis.dto';
import { ScoringService } from './scoring.service';

@ApiTags('analysis')
@Controller('businesses')
export class BusinessAnalysisController {
  constructor(
    private readonly analysis: AnalysisService,
    private readonly scoring: ScoringService,
  ) {}

  @Post(':id/presence/inspect')
  @Roles('ADMIN', 'ANALYST')
  @ApiOperation({ summary: 'Inspecciona el sitio web y guarda evidencia de presencia digital' })
  inspectPresence(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
  ): Promise<DigitalPresenceDto> {
    return this.analysis.inspectPresence(user.id, id);
  }

  @Post(':id/analyze')
  @Roles('ADMIN', 'ANALYST')
  @ApiOperation({ summary: 'Ejecuta análisis de presencia, oportunidades y scoring' })
  analyze(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Body() dto: AnalyzeBusinessDto,
  ): Promise<BusinessAnalysisDto> {
    return this.analysis.runAnalysis(user.id, id, dto.type ?? 'GENERAL');
  }

  @Get(':id/analyses')
  listAnalyses(@Param('id') id: string): Promise<BusinessAnalysisDto[]> {
    return this.analysis.listAnalyses(id);
  }

  @Get(':id/opportunities')
  listOpportunities(@Param('id') id: string): Promise<OpportunityDto[]> {
    return this.analysis.listOpportunities(id);
  }

  @Post(':id/score')
  @Roles('ADMIN', 'ANALYST')
  @ApiOperation({ summary: 'Calcula y guarda el scoring comercial explicable' })
  score(
    @Param('id') id: string,
  ): Promise<LeadScoreDto> {
    return this.scoring.scoreBusiness(id);
  }

  @Get(':id/scores')
  listScores(@Param('id') id: string): Promise<LeadScoreDto[]> {
    return this.scoring.listScores(id);
  }
}

@ApiTags('analysis')
@Controller('analysis')
export class AnalysisController {
  constructor(private readonly analysis: AnalysisService) {}

  @Get('overview')
  @ApiOperation({ summary: 'Resumen de análisis y oportunidades recientes' })
  overview() {
    return this.analysis.overview();
  }

  @Get(':id')
  getAnalysis(@Param('id') id: string): Promise<BusinessAnalysisDto> {
    return this.analysis.getAnalysis(id);
  }
}

@ApiTags('scoring')
@Controller('scoring')
export class ScoringController {
  constructor(private readonly scoring: ScoringService) {}

  @Get('ml-readiness')
  @ApiOperation({ summary: 'Evalúa si hay datos suficientes para un modelo supervisado' })
  mlReadiness() {
    return this.scoring.getMlReadiness();
  }
}
