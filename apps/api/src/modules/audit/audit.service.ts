import { Injectable } from '@nestjs/common';
import type { AuditLogEntry, PaginatedResponse } from '@smartlead/shared-types';
import type { Prisma } from '../../generated/prisma/client';
import { PrismaService } from '../../database/prisma.service';
import { normalizePagination, paginated } from '../../common/utils/pagination';

export interface AuditListQuery {
  page?: number;
  pageSize?: number;
  action?: string;
  entityType?: string;
  actorId?: string;
}

@Injectable()
export class AuditService {
  constructor(private readonly prisma: PrismaService) {}

  async list(
    query: AuditListQuery,
  ): Promise<PaginatedResponse<AuditLogEntry>> {
    const { page, pageSize, skip, take } = normalizePagination(
      query.page,
      query.pageSize,
    );
    const where: Prisma.AuditLogWhereInput = {};
    if (query.action) where.action = { contains: query.action, mode: 'insensitive' };
    if (query.entityType) where.entityType = query.entityType;
    if (query.actorId) where.actorId = query.actorId;
    const [rows, total] = await Promise.all([
      this.prisma.auditLog.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip,
        take,
        include: {
          actor: { select: { id: true, email: true, name: true } },
        },
      }),
      this.prisma.auditLog.count({ where }),
    ]);
    return paginated(
      rows.map((row) => ({
        id: row.id,
        actorId: row.actorId,
        actor: row.actor,
        action: row.action,
        entityType: row.entityType,
        entityId: row.entityId,
        metadata: row.metadata as AuditLogEntry['metadata'],
        createdAt: row.createdAt.toISOString(),
      })),
      total,
      page,
      pageSize,
    );
  }
}
