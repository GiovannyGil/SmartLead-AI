import { Type } from 'class-transformer';
import {
  IsArray,
  IsBoolean,
  IsInt,
  IsObject,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
  MinLength,
  ValidateNested,
} from 'class-validator';

export class SearchFilterDto {
  @IsOptional()
  @IsString()
  @MaxLength(80)
  country?: string;

  @IsOptional()
  @IsString()
  @MaxLength(120)
  department?: string;

  @IsOptional()
  @IsString()
  @MaxLength(120)
  city?: string;

  @IsOptional()
  @IsString()
  @MaxLength(120)
  municipality?: string;

  @IsOptional()
  @IsString()
  @MaxLength(60)
  categoryId?: string;

  @IsOptional()
  @IsString()
  @MaxLength(60)
  subcategoryId?: string;

  @IsOptional()
  @IsString()
  @MaxLength(200)
  keywords?: string;

  @IsOptional()
  @IsString()
  @MaxLength(120)
  establishmentType?: string;

  @IsOptional()
  @IsBoolean()
  hasWebsite?: boolean;

  @IsOptional()
  @IsBoolean()
  hasSocial?: boolean;

  @IsOptional()
  @IsBoolean()
  hasContactChannels?: boolean;

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  digitalPresence?: string[];

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  sources?: string[];

  @IsOptional()
  @IsString()
  @MaxLength(20000)
  manualEntries?: string;

  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(200)
  limit?: number;
}

export class CreateSearchDto {
  @IsString()
  @MinLength(2)
  @MaxLength(160)
  name!: string;

  @IsOptional()
  @IsString()
  @MaxLength(1000)
  description?: string;

  @IsOptional()
  @IsBoolean()
  isSaved?: boolean;

  @IsObject()
  @ValidateNested()
  @Type(() => SearchFilterDto)
  filters!: SearchFilterDto;
}

export class UpdateSearchDto {
  @IsOptional()
  @IsString()
  @MinLength(2)
  @MaxLength(160)
  name?: string;

  @IsOptional()
  @IsString()
  @MaxLength(1000)
  description?: string | null;

  @IsOptional()
  @IsBoolean()
  isSaved?: boolean;

  @IsOptional()
  @IsObject()
  @ValidateNested()
  @Type(() => SearchFilterDto)
  filters?: SearchFilterDto;
}

export class SearchListQueryDto {
  @IsOptional()
  @IsString()
  @MaxLength(160)
  q?: string;

  @IsOptional()
  @IsString()
  savedOnly?: string;
}
