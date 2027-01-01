import {
  IsArray,
  IsIn,
  IsOptional,
  IsString,
  MaxLength,
  MinLength,
} from 'class-validator';
import {
  PROPOSAL_STATUSES,
  type ProposalStatus,
} from '@smartlead/shared-constants';
import { PaginationQueryDto } from '../../../common/dto/pagination-query.dto';

export class CreateProposalDto {
  @IsString()
  @MaxLength(60)
  businessId!: string;

  @IsOptional()
  @IsString()
  @MaxLength(60)
  contactId?: string | null;

  @IsString()
  @MinLength(2)
  @MaxLength(200)
  title!: string;

  @IsString()
  @MinLength(10)
  @MaxLength(30000)
  content!: string;

  @IsOptional()
  @IsIn(PROPOSAL_STATUSES)
  status?: ProposalStatus;
}

export class UpdateProposalDto {
  @IsOptional()
  @IsString()
  @MaxLength(60)
  contactId?: string | null;

  @IsOptional()
  @IsString()
  @MinLength(2)
  @MaxLength(200)
  title?: string;

  @IsOptional()
  @IsString()
  @MinLength(10)
  @MaxLength(30000)
  content?: string;

  @IsOptional()
  @IsIn(PROPOSAL_STATUSES)
  status?: ProposalStatus;
}

export class GenerateProposalDto {
  @IsString()
  @MaxLength(60)
  businessId!: string;

  @IsOptional()
  @IsString()
  @MaxLength(60)
  contactId?: string | null;

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  opportunityIds?: string[];

  @IsOptional()
  @IsIn(['profesional', 'cercano', 'directo'])
  tone?: 'profesional' | 'cercano' | 'directo';
}

export class ProposalListQueryDto extends PaginationQueryDto {
  @IsOptional()
  @IsString()
  @MaxLength(160)
  q?: string;

  @IsOptional()
  @IsString()
  @MaxLength(60)
  businessId?: string;

  @IsOptional()
  @IsIn(PROPOSAL_STATUSES)
  status?: ProposalStatus;
}
