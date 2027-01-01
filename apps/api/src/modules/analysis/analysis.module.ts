import { Module } from '@nestjs/common';
import {
  AnalysisController,
  BusinessAnalysisController,
  ScoringController,
} from './analysis.controller';
import { AnalysisService } from './analysis.service';
import { ScoringService } from './scoring.service';

@Module({
  controllers: [
    BusinessAnalysisController,
    AnalysisController,
    ScoringController,
  ],
  providers: [AnalysisService, ScoringService],
  exports: [AnalysisService, ScoringService],
})
export class AnalysisModule {}
