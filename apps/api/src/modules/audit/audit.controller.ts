import { Controller, Get, Query } from '@nestjs/common';
import { Type } from 'class-transformer';
import { IsInt, IsOptional, IsString, Max, MaxLength, Min } from 'class-validator';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import type {
  AuditLogEntry,
  PaginatedResponse,
} from '@smartlead/shared-types';
import { Roles } from '../../common/decorators/roles.decorator';
import { AuditService } from './audit.service';

export class AuditQueryDto {
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page?: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  pageSize?: number;

  @IsOptional()
  @IsString()
  @MaxLength(120)
  action?: string;

  @IsOptional()
  @IsString()
  @MaxLength(80)
  entityType?: string;

  @IsOptional()
  @IsString()
  @MaxLength(60)
  actorId?: string;
}

@ApiTags('audit')
@Roles('ADMIN')
@Controller('audit')
export class AuditController {
  constructor(private readonly audit: AuditService) {}

  @Get()
  @ApiOperation({ summary: 'Registro de auditoría de operaciones sensibles (ADMIN)' })
  list(
    @Query() query: AuditQueryDto,
  ): Promise<PaginatedResponse<AuditLogEntry>> {
    return this.audit.list(query);
  }
}
