import { Type } from 'class-transformer';
import {
  IsBoolean,
  IsEmail,
  IsIn,
  IsNumber,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
  MinLength,
  ValidateNested,
} from 'class-validator';
import {
  CONTACT_TYPES,
  LEAD_STATUSES,
  SOURCE_TYPES,
  type ContactType,
  type LeadStatus,
  type SourceType,
} from '@smartlead/shared-constants';
import { PaginationQueryDto } from '../../../common/dto/pagination-query.dto';

export class BusinessLocationInputDto {
  @IsOptional()
  @IsString()
  @MaxLength(80)
  label?: string | null;

  @IsOptional()
  @IsString()
  @MaxLength(250)
  addressLine?: string | null;

  @IsOptional()
  @IsString()
  @MaxLength(120)
  city?: string | null;

  @IsOptional()
  @IsString()
  @MaxLength(120)
  department?: string | null;

  @IsOptional()
  @IsString()
  @MaxLength(80)
  country?: string;

  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(-90)
  @Max(90)
  latitude?: number | null;

  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(-180)
  @Max(180)
  longitude?: number | null;

  @IsOptional()
  @IsBoolean()
  isPrimary?: boolean;
}

export class BusinessSourceInputDto {
  @IsOptional()
  @IsIn(SOURCE_TYPES)
  sourceType?: SourceType;

  @IsOptional()
  @IsString()
  @MaxLength(120)
  provider?: string | null;

  @IsOptional()
  @IsString()
  @MaxLength(2048)
  sourceUrl?: string | null;

  @IsOptional()
  @IsString()
  @MaxLength(1000)
  notes?: string | null;
}

export class BusinessContactInputDto {
  @IsOptional()
  @IsString()
  @MaxLength(160)
  name?: string | null;

  @IsOptional()
  @IsEmail()
  @MaxLength(254)
  email?: string | null;

  @IsOptional()
  @IsString()
  @MaxLength(60)
  phone?: string | null;

  @IsOptional()
  @IsIn(CONTACT_TYPES)
  type?: ContactType;

  @IsOptional()
  @IsString()
  @MaxLength(1000)
  notes?: string | null;
}

export class CreateBusinessDto {
  @IsString()
  @MinLength(2)
  @MaxLength(200)
  name!: string;

  @IsOptional()
  @IsString()
  @MaxLength(2000)
  description?: string | null;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  website?: string | null;

  @IsOptional()
  @IsIn(LEAD_STATUSES)
  leadStatus?: LeadStatus;

  @IsOptional()
  @IsString()
  @MaxLength(4000)
  internalNotes?: string | null;

  @IsOptional()
  @IsString()
  @MaxLength(60)
  categoryId?: string | null;

  @IsOptional()
  @ValidateNested()
  @Type(() => BusinessLocationInputDto)
  location?: BusinessLocationInputDto | null;

  @IsOptional()
  @ValidateNested()
  @Type(() => BusinessSourceInputDto)
  source?: BusinessSourceInputDto | null;

  @IsOptional()
  @ValidateNested()
  @Type(() => BusinessContactInputDto)
  contact?: BusinessContactInputDto | null;
}

export class UpdateBusinessDto {
  @IsOptional()
  @IsString()
  @MinLength(2)
  @MaxLength(200)
  name?: string;

  @IsOptional()
  @IsString()
  @MaxLength(2000)
  description?: string | null;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  website?: string | null;

  @IsOptional()
  @IsIn(LEAD_STATUSES)
  leadStatus?: LeadStatus;

  @IsOptional()
  @IsString()
  @MaxLength(4000)
  internalNotes?: string | null;

  @IsOptional()
  @IsString()
  @MaxLength(60)
  categoryId?: string | null;
}

export class UpdateBusinessStatusDto {
  @IsIn(LEAD_STATUSES)
  status!: LeadStatus;
}

export class BusinessListQueryDto extends PaginationQueryDto {
  @IsOptional()
  @IsString()
  @MaxLength(200)
  q?: string;

  @IsOptional()
  @IsIn(LEAD_STATUSES)
  status?: LeadStatus;

  @IsOptional()
  @IsString()
  @MaxLength(60)
  categoryId?: string;

  @IsOptional()
  @IsString()
  @MaxLength(120)
  city?: string;

  @IsOptional()
  @IsString()
  @MaxLength(120)
  department?: string;

  @IsOptional()
  @IsString()
  @MaxLength(80)
  country?: string;

  @IsOptional()
  @IsIn(['true', 'false'])
  hasWebsite?: 'true' | 'false';

  @IsOptional()
  @IsIn(['true', 'false'])
  hasContact?: 'true' | 'false';

  @IsOptional()
  @IsIn(['true', 'false'])
  hasScore?: 'true' | 'false';

  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  @Max(100)
  scoreMin?: number;

  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  @Max(100)
  scoreMax?: number;

  @IsOptional()
  @IsIn(['name', 'createdAt', 'updatedAt', 'score', 'leadStatus'])
  sortBy?: 'name' | 'createdAt' | 'updatedAt' | 'score' | 'leadStatus';

  @IsOptional()
  @IsIn(['asc', 'desc'])
  sortOrder?: 'asc' | 'desc';
}

export class MergeBusinessDto {
  @IsString()
  @MinLength(1)
  @MaxLength(60)
  targetBusinessId!: string;
}

export class LocationParamsDto {
  @IsString()
  id!: string;
}
