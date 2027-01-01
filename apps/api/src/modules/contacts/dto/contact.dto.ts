import { Type } from 'class-transformer';
import {
  IsBoolean,
  IsEmail,
  IsIn,
  IsOptional,
  IsString,
  MaxLength,
  ValidateNested,
} from 'class-validator';
import {
  CONTACT_TYPES,
  SOURCE_TYPES,
  VERIFICATION_STATUSES,
  type ContactType,
  type SourceType,
  type VerificationStatus,
} from '@smartlead/shared-constants';
import { PaginationQueryDto } from '../../../common/dto/pagination-query.dto';

export class ContactSourceInputDto {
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
  usageRestrictions?: string | null;

  @IsOptional()
  @IsString()
  @MaxLength(1000)
  notes?: string | null;
}

export class ContactInputDto {
  @IsOptional()
  @IsString()
  @MaxLength(60)
  businessId?: string;

  @IsOptional()
  @IsString()
  @MaxLength(160)
  name?: string | null;

  @IsOptional()
  @IsString()
  @MaxLength(120)
  role?: string | null;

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
  @IsIn(VERIFICATION_STATUSES)
  verificationStatus?: VerificationStatus;

  @IsOptional()
  @IsBoolean()
  isPrimary?: boolean;

  @IsOptional()
  @IsString()
  @MaxLength(2000)
  notes?: string | null;

  @IsOptional()
  @ValidateNested()
  @Type(() => ContactSourceInputDto)
  source?: ContactSourceInputDto | null;
}

export class UpdateContactDto {
  @IsOptional()
  @IsString()
  @MaxLength(160)
  name?: string | null;

  @IsOptional()
  @IsString()
  @MaxLength(120)
  role?: string | null;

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
  @IsIn(VERIFICATION_STATUSES)
  verificationStatus?: VerificationStatus;

  @IsOptional()
  @IsBoolean()
  isPrimary?: boolean;

  @IsOptional()
  @IsString()
  @MaxLength(2000)
  notes?: string | null;
}

export class ContactListQueryDto extends PaginationQueryDto {
  @IsOptional()
  @IsString()
  @MaxLength(160)
  q?: string;

  @IsOptional()
  @IsString()
  @MaxLength(60)
  businessId?: string;

  @IsOptional()
  @IsIn(CONTACT_TYPES)
  type?: ContactType;

  @IsOptional()
  @IsIn(VERIFICATION_STATUSES)
  verificationStatus?: VerificationStatus;

  @IsOptional()
  @IsIn(['true', 'false'])
  suppressed?: 'true' | 'false';
}
