import {
  IsDateString,
  IsIn,
  IsOptional,
  IsString,
  MaxLength,
} from 'class-validator';
import {
  COMMUNICATION_CHANNELS,
  COMMUNICATION_DIRECTIONS,
  type CommunicationChannel,
  type CommunicationDirection,
} from '@smartlead/shared-constants';
import { PaginationQueryDto } from '../../../common/dto/pagination-query.dto';

export class CommunicationInputDto {
  @IsString()
  @MaxLength(60)
  businessId!: string;

  @IsOptional()
  @IsString()
  @MaxLength(60)
  contactId?: string | null;

  @IsOptional()
  @IsString()
  @MaxLength(60)
  proposalId?: string | null;

  @IsIn(COMMUNICATION_CHANNELS)
  channel!: CommunicationChannel;

  @IsOptional()
  @IsIn(COMMUNICATION_DIRECTIONS)
  direction?: CommunicationDirection;

  @IsOptional()
  @IsString()
  @MaxLength(300)
  subject?: string | null;

  @IsOptional()
  @IsString()
  @MaxLength(10000)
  content?: string | null;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  outcome?: string | null;

  @IsOptional()
  @IsString()
  @MaxLength(2000)
  notes?: string | null;

  @IsOptional()
  @IsDateString()
  occurredAt?: string;
}

export class UpdateCommunicationDto {
  @IsOptional()
  @IsIn(COMMUNICATION_CHANNELS)
  channel?: CommunicationChannel;

  @IsOptional()
  @IsIn(COMMUNICATION_DIRECTIONS)
  direction?: CommunicationDirection;

  @IsOptional()
  @IsString()
  @MaxLength(300)
  subject?: string | null;

  @IsOptional()
  @IsString()
  @MaxLength(10000)
  content?: string | null;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  outcome?: string | null;

  @IsOptional()
  @IsString()
  @MaxLength(2000)
  notes?: string | null;

  @IsOptional()
  @IsDateString()
  occurredAt?: string;
}

export class CommunicationListQueryDto extends PaginationQueryDto {
  @IsOptional()
  @IsString()
  @MaxLength(60)
  businessId?: string;

  @IsOptional()
  @IsString()
  @MaxLength(60)
  contactId?: string;

  @IsOptional()
  @IsIn(COMMUNICATION_CHANNELS)
  channel?: CommunicationChannel;

  @IsOptional()
  @IsIn(COMMUNICATION_DIRECTIONS)
  direction?: CommunicationDirection;

  @IsOptional()
  @IsString()
  @MaxLength(160)
  q?: string;
}
