import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  LeadStatus as PrismaLeadStatus,
  type Prisma,
} from '../../generated/prisma/client';
import {
  LEAD_STATUS_LABELS,
  LEAD_STATUS_TO_PRISMA,
  type LeadStatus,
} from '@smartlead/shared-constants';
import type {
  BusinessDetail,
  BusinessListResponse,
  BusinessSummary,
  ScoringFactor,
} from '@smartlead/shared-types';
import { PrismaService } from '../../database/prisma.service';
import { AuditService } from '../../common/services/audit.service';
import {
  DeduplicationService,
  type DuplicateCandidate,
} from '../../common/services/deduplication.service';
import {
  fingerprintBusiness,
  normalizeBusinessName,
  normalizeDomain,
  normalizeEmail,
  normalizePhone,
  normalizeWebsite,
} from '../../common/utils/normalization';
import { normalizePagination, paginated } from '../../common/utils/pagination';
import type {
  BusinessListQueryDto,
  BusinessLocationInputDto,
  BusinessSourceInputDto,
  CreateBusinessDto,
  UpdateBusinessDto,
} from './dto/business.dto';

export function toApiLeadStatus(value: string): LeadStatus {
  return value.toLowerCase() as LeadStatus;
}

export function toPrismaLeadStatus(value: LeadStatus): PrismaLeadStatus {
  return LEAD_STATUS_TO_PRISMA[value] as PrismaLeadStatus;
}

const CURRENT_SCORE_INCLUDE = {
  where: { isCurrent: true },
  orderBy: { calculatedAt: 'desc' as const },
  take: 1,
};

const BUSINESS_LIST_SELECT = {
  id: true,
  name: true,
  normalizedName: true,
  description: true,
  website: true,
  domain: true,
  leadStatus: true,
  internalNotes: true,
  dedupFingerprint: true,
  dedupConfidence: true,
  duplicateOfId: true,
  categoryId: true,
  createdAt: true,
  updatedAt: true,
  category: { select: { id: true, name: true, slug: true } },
  locations: {
    orderBy: [{ isPrimary: 'desc' as const }, { createdAt: 'asc' as const }],
  },
  leadScores: CURRENT_SCORE_INCLUDE,
  _count: {
    select: { opportunities: true, contacts: true, sources: true },
  },
} satisfies Prisma.BusinessSelect;

type BusinessListRow = Prisma.BusinessGetPayload<{
  select: typeof BUSINESS_LIST_SELECT;
}>;

@Injectable()
export class BusinessesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly dedup: DeduplicationService,
    private readonly audit: AuditService,
  ) {}

  async list(query: BusinessListQueryDto): Promise<BusinessListResponse> {
    const { page, pageSize, skip, take } = normalizePagination(
      query.page,
      query.pageSize,
    );
    const where: Prisma.BusinessWhereInput = {};
    if (query.q?.trim()) {
      const q = query.q.trim();
      where.OR = [
        { name: { contains: q, mode: 'insensitive' } },
        { description: { contains: q, mode: 'insensitive' } },
        { domain: { contains: q, mode: 'insensitive' } },
      ];
    }
    if (query.status) {
      where.leadStatus = toPrismaLeadStatus(query.status);
    }
    if (query.categoryId) {
      where.categoryId = query.categoryId;
    }
    if (query.city || query.department || query.country) {
      where.locations = {
        some: {
          ...(query.city
            ? { city: { contains: query.city, mode: 'insensitive' } }
            : {}),
          ...(query.department
            ? { department: { contains: query.department, mode: 'insensitive' } }
            : {}),
          ...(query.country
            ? { country: { contains: query.country, mode: 'insensitive' } }
            : {}),
        },
      };
    }
    if (query.hasWebsite === 'true') {
      where.website = { not: null };
    } else if (query.hasWebsite === 'false') {
      where.website = null;
    }
    if (query.hasContact === 'true') {
      where.contacts = { some: {} };
    } else if (query.hasContact === 'false') {
      where.contacts = { none: {} };
    }
    const scoreFilter: Prisma.IntFilter = {};
    if (query.scoreMin !== undefined) scoreFilter.gte = query.scoreMin;
    if (query.scoreMax !== undefined) scoreFilter.lte = query.scoreMax;
    if (query.hasScore === 'true' || Object.keys(scoreFilter).length > 0) {
      where.leadScores = {
        some: {
          isCurrent: true,
          ...(Object.keys(scoreFilter).length > 0 ? { score: scoreFilter } : {}),
        },
      };
    } else if (query.hasScore === 'false') {
      where.leadScores = { none: { isCurrent: true } };
    }

    const sortBy = query.sortBy ?? 'createdAt';
    const sortOrder = query.sortOrder ?? 'desc';

    if (sortBy === 'score') {
      const rows = await this.prisma.business.findMany({
        where,
        select: BUSINESS_LIST_SELECT,
      });
      const mapped = rows
        .map((row) => this.toSummary(row))
        .sort((a, b) => {
          const aScore = a.currentScore?.score ?? -1;
          const bScore = b.currentScore?.score ?? -1;
          return sortOrder === 'asc' ? aScore - bScore : bScore - aScore;
        });
      return paginated(mapped.slice(skip, skip + take), mapped.length, page, pageSize);
    }

    const orderBy: Prisma.BusinessOrderByWithRelationInput[] = [];
    if (sortBy === 'name') {
      orderBy.push({ name: sortOrder });
    } else if (sortBy === 'leadStatus') {
      orderBy.push({ leadStatus: sortOrder });
    } else if (sortBy === 'updatedAt') {
      orderBy.push({ updatedAt: sortOrder });
    } else if (sortBy === 'createdAt') {
      orderBy.push({ createdAt: sortOrder });
    } else {
      orderBy.push({ createdAt: 'desc' });
    }
    orderBy.push({ id: 'asc' });

    const [rows, total] = await Promise.all([
      this.prisma.business.findMany({
        where,
        select: BUSINESS_LIST_SELECT,
        orderBy,
        skip,
        take,
      }),
      this.prisma.business.count({ where }),
    ]);
    return paginated(
      rows.map((row) => this.toSummary(row)),
      total,
      page,
      pageSize,
    );
  }

  async getById(id: string): Promise<BusinessDetail> {
    const business = await this.prisma.business.findUnique({
      where: { id },
      include: {
        category: { select: { id: true, name: true, slug: true } },
        locations: {
          orderBy: [{ isPrimary: 'desc' }, { createdAt: 'asc' }],
        },
        sources: { orderBy: { collectedAt: 'desc' } },
        digitalPresence: { orderBy: { inspectedAt: 'desc' }, take: 10 },
        analyses: {
          orderBy: { createdAt: 'desc' },
          take: 15,
          include: {
            opportunities: { orderBy: { createdAt: 'desc' } },
          },
        },
        opportunities: {
          orderBy: [{ isActive: 'desc' }, { createdAt: 'desc' }],
        },
        leadScores: {
          orderBy: { calculatedAt: 'desc' },
          take: 15,
        },
        contacts: { orderBy: [{ isPrimary: 'desc' }, { createdAt: 'desc' }] },
        proposals: { orderBy: { createdAt: 'desc' } },
        communications: {
          orderBy: { occurredAt: 'desc' },
          take: 30,
        },
        possibleDuplicates: {
          select: {
            id: true,
            name: true,
            dedupConfidence: true,
            leadStatus: true,
          },
        },
        _count: { select: { opportunities: true, contacts: true, sources: true } },
      },
    });
    if (!business) {
      throw new NotFoundException('Negocio no encontrado');
    }
    return this.toDetail(business);
  }

  async create(
    actorId: string,
    dto: CreateBusinessDto,
  ): Promise<BusinessDetail> {
    const name = dto.name.trim();
    if (dto.categoryId) {
      await this.ensureCategoryExists(dto.categoryId);
    }

    const website = this.parseWebsite(dto.website);
    const domain = normalizeDomain(website);
    const normalizedName = normalizeBusinessName(name);
    const location = dto.location ? this.sanitizeLocation(dto.location) : null;
    const city = location?.city ?? null;
    const fingerprint = fingerprintBusiness(name, city);

    const email = normalizeEmail(dto.contact?.email);
    const phone = normalizePhone(dto.contact?.phone);
    if (dto.contact?.email && !email) {
      throw new BadRequestException('El correo de contacto no es válido');
    }
    if (dto.contact?.phone && !phone) {
      throw new BadRequestException('El teléfono de contacto no es válido');
    }

    const candidate: DuplicateCandidate = {
      name,
      domain,
      phones: [phone],
      emails: [email],
      city,
      addressLine: location?.addressLine ?? null,
    };
    const duplicate = await this.dedup.findBestDuplicate(candidate);

    const source = dto.source ?? {};
    const sourceType = source.sourceType ?? 'MANUAL';
    const contactType =
      dto.contact?.type ?? (email ? 'EMAIL' : phone ? 'PHONE' : 'OTHER');

    const business = await this.prisma.business.create({
      data: {
        name,
        normalizedName,
        description: dto.description?.trim() || null,
        website,
        domain,
        leadStatus: dto.leadStatus
          ? toPrismaLeadStatus(dto.leadStatus)
          : 'NEW',
        internalNotes: dto.internalNotes?.trim() || null,
        dedupFingerprint: fingerprint,
        dedupConfidence: duplicate?.score ?? null,
        duplicateOfId: duplicate?.id ?? null,
        categoryId: dto.categoryId || null,
        locations: location
          ? { create: { ...location, isPrimary: true } }
          : undefined,
        sources: {
          create: {
            sourceType,
            provider: source.provider?.trim() || (sourceType === 'MANUAL' ? 'Carga manual' : null),
            sourceUrl: source.sourceUrl?.trim() || null,
            notes: source.notes?.trim() || null,
          },
        },
        contacts:
          dto.contact && (email || phone || dto.contact.name)
            ? {
                create: {
                  name: dto.contact.name?.trim() || null,
                  email,
                  phone,
                  type: contactType,
                  notes: dto.contact.notes?.trim() || null,
                  isPrimary: true,
                  verificationStatus: 'UNVERIFIED',
                  sources: {
                    create: {
                      sourceType,
                      provider: source.provider?.trim() || 'Carga manual',
                      sourceUrl: source.sourceUrl?.trim() || null,
                      usageRestrictions:
                        'Dato comercial obtenido manualmente. Verificar legitimidad y base legal antes de contactar.',
                      notes: source.notes?.trim() || null,
                    },
                  },
                },
              }
            : undefined,
      },
      select: { id: true },
    });

    await this.audit.log(actorId, 'business.created', 'Business', business.id, {
      name,
      duplicateOfId: duplicate?.id ?? null,
      duplicateConfidence: duplicate?.score ?? null,
      sourceType,
    });
    return this.getById(business.id);
  }

  async update(
    actorId: string,
    id: string,
    dto: UpdateBusinessDto,
  ): Promise<BusinessDetail> {
    const existing = await this.prisma.business.findUnique({
      where: { id },
      include: {
        locations: {
          orderBy: [{ isPrimary: 'desc' }, { createdAt: 'asc' }],
          take: 1,
        },
      },
    });
    if (!existing) {
      throw new NotFoundException('Negocio no encontrado');
    }
    if (dto.categoryId) {
      await this.ensureCategoryExists(dto.categoryId);
    }
    const data: Prisma.BusinessUpdateInput = {};
    if (dto.name !== undefined) {
      data.name = dto.name.trim();
      data.normalizedName = normalizeBusinessName(dto.name);
      data.dedupFingerprint = fingerprintBusiness(
        dto.name,
        existing.locations[0]?.city ?? null,
      );
    }
    if (dto.description !== undefined) {
      data.description = dto.description?.trim() || null;
    }
    if (dto.website !== undefined) {
      const website = this.parseWebsite(dto.website);
      data.website = website;
      data.domain = normalizeDomain(website);
    }
    if (dto.leadStatus !== undefined) {
      data.leadStatus = toPrismaLeadStatus(dto.leadStatus);
    }
    if (dto.internalNotes !== undefined) {
      data.internalNotes = dto.internalNotes?.trim() || null;
    }
    if (dto.categoryId !== undefined) {
      data.category = dto.categoryId
        ? { connect: { id: dto.categoryId } }
        : { disconnect: true };
    }
    await this.prisma.business.update({ where: { id }, data });
    await this.audit.log(actorId, 'business.updated', 'Business', id, {
      fields: Object.keys(dto),
    });
    return this.getById(id);
  }

  async updateStatus(
    actorId: string,
    id: string,
    status: LeadStatus,
  ): Promise<BusinessDetail> {
    const existing = await this.prisma.business.findUnique({ where: { id } });
    if (!existing) {
      throw new NotFoundException('Negocio no encontrado');
    }
    await this.prisma.business.update({
      where: { id },
      data: { leadStatus: toPrismaLeadStatus(status) },
    });
    await this.audit.log(actorId, 'business.status_changed', 'Business', id, {
      from: toApiLeadStatus(existing.leadStatus),
      to: status,
    });
    return this.getById(id);
  }

  async remove(actorId: string, id: string): Promise<{ ok: true }> {
    const existing = await this.prisma.business.findUnique({ where: { id } });
    if (!existing) {
      throw new NotFoundException('Negocio no encontrado');
    }
    await this.prisma.business.delete({ where: { id } });
    await this.audit.log(actorId, 'business.deleted', 'Business', id, {
      name: existing.name,
    });
    return { ok: true };
  }

  async addLocation(
    actorId: string,
    businessId: string,
    dto: BusinessLocationInputDto,
  ): Promise<BusinessDetail> {
    await this.ensureBusinessExists(businessId);
    const location = this.sanitizeLocation(dto);
    const count = await this.prisma.businessLocation.count({
      where: { businessId },
    });
    const isPrimary = dto.isPrimary === true || count === 0;
    if (isPrimary) {
      await this.prisma.businessLocation.updateMany({
        where: { businessId },
        data: { isPrimary: false },
      });
    }
    await this.prisma.businessLocation.create({
      data: { ...location, businessId, isPrimary },
    });
    await this.refreshFingerprint(businessId);
    await this.audit.log(actorId, 'business.location_added', 'Business', businessId, {
      city: location.city,
      isPrimary,
    });
    return this.getById(businessId);
  }

  async updateLocation(
    actorId: string,
    businessId: string,
    locationId: string,
    dto: BusinessLocationInputDto,
  ): Promise<BusinessDetail> {
    await this.ensureBusinessExists(businessId);
    const existing = await this.prisma.businessLocation.findFirst({
      where: { id: locationId, businessId },
    });
    if (!existing) {
      throw new NotFoundException('Ubicación no encontrada');
    }
    const location = this.sanitizeLocation(dto);
    if (dto.isPrimary === true && !existing.isPrimary) {
      await this.prisma.businessLocation.updateMany({
        where: { businessId },
        data: { isPrimary: false },
      });
    }
    await this.prisma.businessLocation.update({
      where: { id: locationId },
      data: {
        ...location,
        ...(dto.isPrimary !== undefined ? { isPrimary: dto.isPrimary } : {}),
      },
    });
    await this.refreshFingerprint(businessId);
    await this.audit.log(actorId, 'business.location_updated', 'Business', businessId, {
      locationId,
    });
    return this.getById(businessId);
  }

  async removeLocation(
    actorId: string,
    businessId: string,
    locationId: string,
  ): Promise<BusinessDetail> {
    await this.ensureBusinessExists(businessId);
    const existing = await this.prisma.businessLocation.findFirst({
      where: { id: locationId, businessId },
    });
    if (!existing) {
      throw new NotFoundException('Ubicación no encontrada');
    }
    await this.prisma.businessLocation.delete({ where: { id: locationId } });
    if (existing.isPrimary) {
      const next = await this.prisma.businessLocation.findFirst({
        where: { businessId },
        orderBy: { createdAt: 'asc' },
      });
      if (next) {
        await this.prisma.businessLocation.update({
          where: { id: next.id },
          data: { isPrimary: true },
        });
      }
    }
    await this.refreshFingerprint(businessId);
    await this.audit.log(actorId, 'business.location_removed', 'Business', businessId, {
      locationId,
    });
    return this.getById(businessId);
  }

  async addSource(
    actorId: string,
    businessId: string,
    dto: BusinessSourceInputDto,
  ): Promise<BusinessDetail> {
    await this.ensureBusinessExists(businessId);
    const source = await this.prisma.businessSource.create({
      data: {
        businessId,
        sourceType: dto.sourceType ?? 'MANUAL',
        provider: dto.provider?.trim() || null,
        sourceUrl: dto.sourceUrl?.trim() || null,
        notes: dto.notes?.trim() || null,
      },
    });
    await this.audit.log(actorId, 'business.source_added', 'Business', businessId, {
      sourceId: source.id,
      sourceType: source.sourceType,
    });
    return this.getById(businessId);
  }

  async removeSource(
    actorId: string,
    businessId: string,
    sourceId: string,
  ): Promise<BusinessDetail> {
    const existing = await this.prisma.businessSource.findFirst({
      where: { id: sourceId, businessId },
    });
    if (!existing) {
      throw new NotFoundException('Fuente no encontrada');
    }
    await this.prisma.businessSource.delete({ where: { id: sourceId } });
    await this.audit.log(actorId, 'business.source_removed', 'Business', businessId, {
      sourceId,
    });
    return this.getById(businessId);
  }

  async listDuplicates(id: string): Promise<BusinessSummary[]> {
    await this.ensureBusinessExists(id);
    const rows = await this.prisma.business.findMany({
      where: {
        OR: [{ duplicateOfId: id }, { id: { in: await this.duplicateIdsOf(id) } }],
      },
      select: BUSINESS_LIST_SELECT,
      take: 50,
    });
    return rows.map((row) => this.toSummary(row));
  }

  async merge(
    actorId: string,
    sourceId: string,
    targetId: string,
  ): Promise<BusinessDetail> {
    if (sourceId === targetId) {
      throw new BadRequestException('No se puede fusionar un negocio consigo mismo');
    }
    const [source, target] = await Promise.all([
      this.prisma.business.findUnique({ where: { id: sourceId } }),
      this.prisma.business.findUnique({ where: { id: targetId } }),
    ]);
    if (!source || !target) {
      throw new NotFoundException('Negocio origen o destino no encontrado');
    }
    await this.prisma.$transaction(async (tx) => {
      await tx.businessLocation.updateMany({
        where: { businessId: sourceId },
        data: { businessId: targetId, isPrimary: false },
      });
      await tx.businessSource.updateMany({
        where: { businessId: sourceId },
        data: { businessId: targetId },
      });
      await tx.digitalPresence.updateMany({
        where: { businessId: sourceId },
        data: { businessId: targetId },
      });
      await tx.businessAnalysis.updateMany({
        where: { businessId: sourceId },
        data: { businessId: targetId },
      });
      await tx.opportunity.updateMany({
        where: { businessId: sourceId },
        data: { businessId: targetId },
      });
      await tx.leadScore.updateMany({
        where: { businessId: sourceId },
        data: { businessId: targetId },
      });
      await tx.contact.updateMany({
        where: { businessId: sourceId },
        data: { businessId: targetId },
      });
      await tx.proposal.updateMany({
        where: { businessId: sourceId },
        data: { businessId: targetId },
      });
      await tx.communication.updateMany({
        where: { businessId: sourceId },
        data: { businessId: targetId },
      });
      await tx.aIAnalysis.updateMany({
        where: { businessId: sourceId },
        data: { businessId: targetId },
      });
      const campaignLinks = await tx.campaignBusiness.findMany({
        where: { businessId: sourceId },
        select: { campaignId: true, addedAt: true },
      });
      if (campaignLinks.length > 0) {
        await tx.campaignBusiness.createMany({
          data: campaignLinks.map((link) => ({
            campaignId: link.campaignId,
            businessId: targetId,
            addedAt: link.addedAt,
          })),
          skipDuplicates: true,
        });
      }
      await tx.business.updateMany({
        where: { duplicateOfId: sourceId },
        data: { duplicateOfId: targetId },
      });
      if (target.duplicateOfId === sourceId) {
        await tx.business.update({
          where: { id: targetId },
          data: { duplicateOfId: null, dedupConfidence: null },
        });
      }
      // Las ubicaciones del destino que quedaron sin primaria reciben una.
      const targetLocations = await tx.businessLocation.findMany({
        where: { businessId: targetId },
        orderBy: { createdAt: 'asc' },
      });
      if (targetLocations.length > 0 && !targetLocations.some((l) => l.isPrimary)) {
        const first = targetLocations[0];
        if (first) {
          await tx.businessLocation.update({
            where: { id: first.id },
            data: { isPrimary: true },
          });
        }
      }
      await tx.business.delete({ where: { id: sourceId } });
      await tx.business.update({
        where: { id: targetId },
        data: { dedupConfidence: null },
      });
    });
    await this.audit.log(actorId, 'business.merged', 'Business', targetId, {
      sourceId,
      sourceName: source.name,
      targetName: target.name,
    });
    return this.getById(targetId);
  }

  private async duplicateIdsOf(id: string): Promise<string[]> {
    const rows = await this.prisma.business.findMany({
      where: { duplicateOfId: id },
      select: { id: true },
    });
    return rows.map((row) => row.id);
  }

  private async ensureBusinessExists(id: string): Promise<void> {
    const existing = await this.prisma.business.findUnique({
      where: { id },
      select: { id: true },
    });
    if (!existing) {
      throw new NotFoundException('Negocio no encontrado');
    }
  }

  private async ensureCategoryExists(id: string): Promise<void> {
    const category = await this.prisma.businessCategory.findUnique({
      where: { id },
      select: { id: true, isActive: true },
    });
    if (!category) {
      throw new BadRequestException('La categoría seleccionada no existe');
    }
    if (!category.isActive) {
      throw new BadRequestException('La categoría seleccionada está inactiva');
    }
  }

  private parseWebsite(value: string | null | undefined): string | null {
    if (value === null || value === undefined || value.trim() === '') {
      return null;
    }
    if (!normalizeDomain(value)) {
      throw new BadRequestException(
        'El sitio web debe ser una URL http(s) o un dominio válido',
      );
    }
    return normalizeWebsite(value);
  }

  private sanitizeLocation(dto: BusinessLocationInputDto) {
    return {
      label: dto.label?.trim() || null,
      addressLine: dto.addressLine?.trim() || null,
      city: dto.city?.trim() || null,
      department: dto.department?.trim() || null,
      country: dto.country?.trim() || 'Colombia',
      latitude: dto.latitude ?? null,
      longitude: dto.longitude ?? null,
    };
  }

  private async refreshFingerprint(businessId: string): Promise<void> {
    const business = await this.prisma.business.findUnique({
      where: { id: businessId },
      include: {
        locations: {
          orderBy: [{ isPrimary: 'desc' }, { createdAt: 'asc' }],
          take: 1,
        },
      },
    });
    if (!business) return;
    await this.prisma.business.update({
      where: { id: businessId },
      data: {
        dedupFingerprint: fingerprintBusiness(
          business.name,
          business.locations[0]?.city ?? null,
        ),
      },
    });
  }

  private toSummary(row: BusinessListRow): BusinessSummary {
    const score = row.leadScores[0];
    return {
      id: row.id,
      name: row.name,
      normalizedName: row.normalizedName,
      description: row.description,
      website: row.website,
      domain: row.domain,
      leadStatus: toApiLeadStatus(row.leadStatus),
      internalNotes: row.internalNotes,
      dedupFingerprint: row.dedupFingerprint,
      dedupConfidence: row.dedupConfidence,
      duplicateOfId: row.duplicateOfId,
      categoryId: row.categoryId,
      category: row.category,
      locations: row.locations.map((location) => ({
        id: location.id,
        label: location.label,
        addressLine: location.addressLine,
        city: location.city,
        department: location.department,
        country: location.country,
        latitude: location.latitude,
        longitude: location.longitude,
        isPrimary: location.isPrimary,
      })),
      currentScore: score ? this.mapScore(score) : null,
      opportunitiesCount: row._count.opportunities,
      contactsCount: row._count.contacts,
      sourcesCount: row._count.sources,
      createdAt: row.createdAt.toISOString(),
      updatedAt: row.updatedAt.toISOString(),
    };
  }

  private mapScore(score: {
    id: string;
    businessId: string;
    score: number;
    factors: Prisma.JsonValue;
    explanation: string;
    isCurrent: boolean;
    calculatedAt: Date;
  }) {
    return {
      id: score.id,
      businessId: score.businessId,
      score: score.score,
      classification:
        score.score >= 70 ? 'high' : score.score >= 40 ? 'medium' : 'low',
      factors: Array.isArray(score.factors)
        ? (score.factors as unknown as ScoringFactor[])
        : [],
      explanation: score.explanation,
      isCurrent: score.isCurrent,
      calculatedAt: score.calculatedAt.toISOString(),
    } as const;
  }

  private toDetail(
    business: Prisma.BusinessGetPayload<{
      include: {
        category: { select: { id: true; name: true; slug: true } };
        locations: true;
        sources: true;
        digitalPresence: true;
        analyses: { include: { opportunities: true } };
        opportunities: true;
        leadScores: true;
        contacts: true;
        proposals: true;
        communications: true;
        possibleDuplicates: {
          select: {
            id: true;
            name: true;
            dedupConfidence: true;
            leadStatus: true;
          };
        };
        _count: { select: { opportunities: true; contacts: true; sources: true } };
      };
    }>,
  ): BusinessDetail {
    const currentScore =
      business.leadScores.find((score) => score.isCurrent) ??
      business.leadScores[0] ??
      null;
    return {
      id: business.id,
      name: business.name,
      normalizedName: business.normalizedName,
      description: business.description,
      website: business.website,
      domain: business.domain,
      leadStatus: toApiLeadStatus(business.leadStatus),
      internalNotes: business.internalNotes,
      dedupFingerprint: business.dedupFingerprint,
      dedupConfidence: business.dedupConfidence,
      duplicateOfId: business.duplicateOfId,
      categoryId: business.categoryId,
      category: business.category,
      locations: business.locations.map((location) => ({
        id: location.id,
        label: location.label,
        addressLine: location.addressLine,
        city: location.city,
        department: location.department,
        country: location.country,
        latitude: location.latitude,
        longitude: location.longitude,
        isPrimary: location.isPrimary,
      })),
      sources: business.sources.map((source) => ({
        id: source.id,
        businessId: source.businessId,
        sourceType: source.sourceType,
        provider: source.provider,
        sourceUrl: source.sourceUrl,
        externalId: source.externalId,
        rawData: source.rawData as BusinessDetail['sources'][number]['rawData'],
        notes: source.notes,
        collectedAt: source.collectedAt.toISOString(),
        createdAt: source.createdAt.toISOString(),
      })),
      digitalPresence: business.digitalPresence.map((presence) => ({
        id: presence.id,
        businessId: presence.businessId,
        inspectedUrl: presence.inspectedUrl,
        reachable: presence.reachable,
        httpsEnabled: presence.httpsEnabled,
        responsive: presence.responsive,
        mobileFriendly: presence.mobileFriendly,
        hasContactInfo: presence.hasContactInfo,
        hasForms: presence.hasForms,
        hasCatalog: presence.hasCatalog,
        hasOnlineMenu: presence.hasOnlineMenu,
        hasReservations: presence.hasReservations,
        hasOnlineOrders: presence.hasOnlineOrders,
        performanceScore: presence.performanceScore,
        accessibilityScore: presence.accessibilityScore,
        detectedTechnologies: presence.detectedTechnologies,
        evidence: presence.evidence as BusinessDetail['digitalPresence'][number]['evidence'],
        inspectedAt: presence.inspectedAt.toISOString(),
        createdAt: presence.createdAt.toISOString(),
      })),
      analyses: business.analyses.map((analysis) => ({
        id: analysis.id,
        businessId: analysis.businessId,
        analysisType: analysis.analysisType,
        status: analysis.status,
        result: analysis.result as BusinessDetail['analyses'][number]['result'],
        error: analysis.error,
        startedAt: analysis.startedAt?.toISOString() ?? null,
        completedAt: analysis.completedAt?.toISOString() ?? null,
        createdAt: analysis.createdAt.toISOString(),
        updatedAt: analysis.updatedAt.toISOString(),
        opportunities: analysis.opportunities.map((opportunity) =>
          this.mapOpportunity(opportunity),
        ),
      })),
      opportunities: business.opportunities.map((opportunity) =>
        this.mapOpportunity(opportunity),
      ),
      leadScores: business.leadScores.map((score) => this.mapScore(score)),
      currentScore: currentScore ? this.mapScore(currentScore) : null,
      contacts: business.contacts.map((contact) => ({
        id: contact.id,
        name: contact.name,
        role: contact.role,
        email: contact.email,
        phone: contact.phone,
        type: contact.type,
        verificationStatus: contact.verificationStatus,
        isPrimary: contact.isPrimary,
        notes: contact.notes,
      })),
      proposals: business.proposals.map((proposal) => ({
        id: proposal.id,
        businessId: proposal.businessId,
        contactId: proposal.contactId,
        ownerId: proposal.ownerId,
        aiAnalysisId: proposal.aiAnalysisId,
        title: proposal.title,
        content: proposal.content,
        status: proposal.status,
        editedByUser: proposal.editedByUser,
        sentAt: proposal.sentAt?.toISOString() ?? null,
        createdAt: proposal.createdAt.toISOString(),
        updatedAt: proposal.updatedAt.toISOString(),
      })),
      communications: business.communications.map((communication) => ({
        id: communication.id,
        businessId: communication.businessId,
        contactId: communication.contactId,
        proposalId: communication.proposalId,
        channel: communication.channel,
        direction: communication.direction,
        subject: communication.subject,
        content: communication.content,
        outcome: communication.outcome,
        notes: communication.notes,
        occurredAt: communication.occurredAt.toISOString(),
        createdAt: communication.createdAt.toISOString(),
        updatedAt: communication.updatedAt.toISOString(),
      })),
      possibleDuplicates: business.possibleDuplicates.map((duplicate) => ({
        id: duplicate.id,
        name: duplicate.name,
        dedupConfidence: duplicate.dedupConfidence,
        leadStatus: toApiLeadStatus(duplicate.leadStatus),
      })),
      opportunitiesCount: business._count.opportunities,
      contactsCount: business._count.contacts,
      sourcesCount: business._count.sources,
      createdAt: business.createdAt.toISOString(),
      updatedAt: business.updatedAt.toISOString(),
    };
  }

  private mapOpportunity(opportunity: {
    id: string;
    businessId: string;
    analysisId: string | null;
    title: string;
    description: string;
    evidence: string;
    suggestedService: string;
    potentialBenefit: string;
    confidence: 'LOW' | 'MEDIUM' | 'HIGH';
    missingInformation: string[];
    isActive: boolean;
    createdAt: Date;
    updatedAt: Date;
  }) {
    return {
      id: opportunity.id,
      businessId: opportunity.businessId,
      analysisId: opportunity.analysisId,
      title: opportunity.title,
      description: opportunity.description,
      evidence: opportunity.evidence,
      suggestedService: opportunity.suggestedService,
      potentialBenefit: opportunity.potentialBenefit,
      confidence: opportunity.confidence,
      missingInformation: opportunity.missingInformation,
      isActive: opportunity.isActive,
      createdAt: opportunity.createdAt.toISOString(),
      updatedAt: opportunity.updatedAt.toISOString(),
    };
  }

  /** Etiqueta legible usada por auditoria y UI. */
  static statusLabel(status: LeadStatus): string {
    return LEAD_STATUS_LABELS[status];
  }
}
