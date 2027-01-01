import { IsIn, IsOptional, IsString, MaxLength, MinLength } from 'class-validator';
import { SUPPRESSION_TYPES, type SuppressionType } from '@smartlead/shared-constants';

export class SuppressionQueryDto {
  @IsOptional()
  @IsIn(SUPPRESSION_TYPES)
  type?: SuppressionType;

  @IsOptional()
  @IsIn(['true', 'false'])
  includeReleased?: 'true' | 'false';
}

export class CreateSuppressionDto {
  @IsIn(SUPPRESSION_TYPES)
  type!: SuppressionType;

  @IsString()
  @MinLength(2)
  @MaxLength(254)
  value!: string;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  reason?: string;

  @IsOptional()
  @IsString()
  @MaxLength(200)
  source?: string;
}

export class SuppressionCheckBodyDto {
  @IsOptional()
  @IsString()
  @MaxLength(254)
  email?: string;

  @IsOptional()
  @IsString()
  @MaxLength(60)
  phone?: string;

  @IsOptional()
  @IsString()
  @MaxLength(254)
  domain?: string;

  @IsOptional()
  @IsString()
  @MaxLength(60)
  contactId?: string;

  @IsOptional()
  @IsString()
  @MaxLength(60)
  businessId?: string;
}
