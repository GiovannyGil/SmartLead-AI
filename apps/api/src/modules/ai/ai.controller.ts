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
  AIAnalysisDto,
  AIAnalysisResponse,
  AIStatusResponse,
  AuthUser,
  ModelConfigurationDto,
} from '@smartlead/shared-types';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { Roles } from '../../common/decorators/roles.decorator';
import { AiService } from './ai.service';
import {
  AnalyzeBusinessAiDto,
  CreateModelConfigurationDto,
  UpdateModelConfigurationDto,
} from './dto/ai.dto';

@ApiTags('ai')
@Controller('ai')
export class AiController {
  constructor(private readonly ai: AiService) {}

  @Get('status')
  @ApiOperation({ summary: 'Estado de Ollama y modelo configurado' })
  status(): Promise<AIStatusResponse> {
    return this.ai.getStatus();
  }

  @Get('models')
  listModels(): Promise<ModelConfigurationDto[]> {
    return this.ai.listModels();
  }

  @Post('models')
  @Roles('ADMIN')
  createModel(
    @CurrentUser() user: AuthUser,
    @Body() dto: CreateModelConfigurationDto,
  ): Promise<ModelConfigurationDto> {
    return this.ai.createModel(user.id, dto);
  }

  @Patch('models/:id')
  @Roles('ADMIN')
  updateModel(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Body() dto: UpdateModelConfigurationDto,
  ): Promise<ModelConfigurationDto> {
    return this.ai.updateModel(user.id, id, dto);
  }

  @Delete('models/:id')
  @Roles('ADMIN')
  removeModel(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
  ): Promise<{ ok: true }> {
    return this.ai.removeModel(user.id, id);
  }

  @Get('analyses')
  @ApiOperation({ summary: 'Análisis de IA recientes' })
  recentAnalyses(): Promise<AIAnalysisDto[]> {
    return this.ai.listRecentAiAnalyses();
  }
}

@ApiTags('ai')
@Controller('businesses')
export class BusinessAiController {
  constructor(private readonly ai: AiService) {}

  @Post(':id/ai-analyze')
  @Roles('ADMIN', 'ANALYST')
  @ApiOperation({ summary: 'Genera diagnóstico comercial con Ollama' })
  analyze(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Body() dto: AnalyzeBusinessAiDto,
  ): Promise<AIAnalysisResponse> {
    return this.ai.analyzeBusiness(
      user.id,
      id,
      dto.type ?? 'BUSINESS_DIAGNOSIS',
    );
  }

  @Get(':id/ai-analyses')
  listAiAnalyses(@Param('id') id: string): Promise<AIAnalysisDto[]> {
    return this.ai.listBusinessAiAnalyses(id);
  }
}
