import { Injectable, NotFoundException } from '@nestjs/common';
import type { SuppressionDto } from '@smartlead/shared-types';
import type { Prisma } from '../../generated/prisma/client';
import { PrismaService } from '../../database/prisma.service';
import { AuditService } from '../../common/services/audit.service';
import {
  normalizeDomain,
  normalizeSuppressionValue,
} from '../../common/utils/normalization';

export interface SuppressionTarget {
  email?: string | null;
  phone?: string | null;
  domain?: string | null;
  contactId?: string | null;
  businessId?: string | null;
}

@Injectable()
export class SuppressionService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  async list(filters?: {
    type?: string;
    includeReleased?: boolean;
  }): Promise<SuppressionDto[]> {
    const rows = await this.prisma.suppressionRecord.findMany({
      where: {
        ...(filters?.type
          ? { type: filters.type as Prisma.SuppressionRecordWhereInput['type'] }
          : {}),
        ...(filters?.includeReleased ? {} : { isActive: true }),
      },
      orderBy: [{ isActive: 'desc' }, { createdAt: 'desc' }],
      take: 500,
    });
    return rows.map((row) => this.map(row));
  }

  async create(
    actorId: string,
    input: {
      type: 'EMAIL' | 'DOMAIN' | 'PHONE' | 'CONTACT' | 'BUSINESS';
      value: string;
      reason?: string | null;
      source?: string | null;
    },
  ): Promise<SuppressionDto> {
    const normalizedValue = normalizeSuppressionValue(input.type, input.value);
    if (!normalizedValue) {
      throw new NotFoundException('El valor a excluir no es válido');
    }
    const existing = await this.prisma.suppressionRecord.findUnique({
      where: {
        type_normalizedValue: {
          type: input.type,
          normalizedValue,
        },
      },
    });
    let record;
    if (existing) {
      record = await this.prisma.suppressionRecord.update({
        where: { id: existing.id },
        data: {
          isActive: true,
          releasedAt: null,
          reason: input.reason?.trim() || existing.reason,
          source: input.source?.trim() || existing.source,
        },
      });
    } else {
      record = await this.prisma.suppressionRecord.create({
        data: {
          type: input.type,
          value: input.value.trim(),
          normalizedValue,
          reason: input.reason?.trim() || null,
          source: input.source?.trim() || 'manual',
          isActive: true,
        },
      });
    }
    await this.audit.log(actorId, 'suppression.created', 'SuppressionRecord', record.id, {
      type: record.type,
      normalizedValue: record.normalizedValue,
    });
    return this.map(record);
  }

  async release(actorId: string, id: string): Promise<SuppressionDto> {
    const existing = await this.prisma.suppressionRecord.findUnique({
      where: { id },
    });
    if (!existing) {
      throw new NotFoundException('Registro de exclusión no encontrado');
    }
    const record = await this.prisma.suppressionRecord.update({
      where: { id },
      data: { isActive: false, releasedAt: new Date() },
    });
    await this.audit.log(actorId, 'suppression.released', 'SuppressionRecord', id, {
      type: record.type,
      normalizedValue: record.normalizedValue,
    });
    return this.map(record);
  }

  async check(input: SuppressionTarget): Promise<SuppressionDto | null> {
    const candidates: Array<{ type: SuppressionDto['type']; normalizedValue: string }> =
      [];
    if (input.businessId) {
      candidates.push({ type: 'BUSINESS', normalizedValue: input.businessId });
    }
    if (input.contactId) {
      candidates.push({ type: 'CONTACT', normalizedValue: input.contactId });
    }
    if (input.email?.trim()) {
      const normalizedEmail = normalizeSuppressionValue('EMAIL', input.email);
      candidates.push({ type: 'EMAIL', normalizedValue: normalizedEmail });
      const domain = normalizeDomain(input.email);
      if (domain) {
        candidates.push({ type: 'DOMAIN', normalizedValue: domain });
      }
    }
    if (input.phone?.trim()) {
      candidates.push({
        type: 'PHONE',
        normalizedValue: normalizeSuppressionValue('PHONE', input.phone),
      });
    }
    if (input.domain?.trim()) {
      const domain = normalizeDomain(input.domain);
      if (domain) {
        candidates.push({ type: 'DOMAIN', normalizedValue: domain });
      }
    }
    if (candidates.length === 0) {
      return null;
    }
    const record = await this.prisma.suppressionRecord.findFirst({
      where: {
        isActive: true,
        OR: candidates,
      },
      orderBy: { createdAt: 'asc' },
    });
    return record ? this.map(record) : null;
  }

  async isSuppressed(target: SuppressionTarget): Promise<boolean> {
    return Boolean(await this.check(target));
  }

  private map(record: {
    id: string;
    type: SuppressionDto['type'];
    value: string;
    normalizedValue: string;
    reason: string | null;
    source: string | null;
    isActive: boolean;
    createdAt: Date;
    releasedAt: Date | null;
  }): SuppressionDto {
    return {
      id: record.id,
      type: record.type,
      value: record.value,
      normalizedValue: record.normalizedValue,
      reason: record.reason,
      source: record.source,
      isActive: record.isActive,
      createdAt: record.createdAt.toISOString(),
      releasedAt: record.releasedAt?.toISOString() ?? null,
    };
  }
}
