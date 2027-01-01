import { IsInt, IsObject, IsOptional, Max, Min } from 'class-validator';

export class UpdateScoringWeightsDto {
  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(60)
  opportunities?: number;

  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(40)
  informationQuality?: number;

  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(40)
  digitalPresence?: number;

  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(40)
  contactability?: number;

  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(40)
  serviceCompatibility?: number;

  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(40)
  needEvidence?: number;

  @IsOptional()
  @IsInt()
  @Min(50)
  @Max(95)
  highPotentialThreshold?: number;
}

export class UpdateProviderFlagsDto {
  @IsObject()
  providers!: Record<string, boolean>;
}
