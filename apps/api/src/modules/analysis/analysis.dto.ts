import { IsIn, IsOptional } from 'class-validator';

const ANALYSIS_TYPE_VALUES = [
  'DIGITAL_PRESENCE',
  'COMMERCIAL_DIAGNOSIS',
  'OPPORTUNITY',
  'GENERAL',
] as const;

export class AnalyzeBusinessDto {
  @IsOptional()
  @IsIn(ANALYSIS_TYPE_VALUES)
  type?: (typeof ANALYSIS_TYPE_VALUES)[number];
}
