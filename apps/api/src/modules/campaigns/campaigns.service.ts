import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  LEAD_STATUS_TO_PRISMA,
  type LeadStatus,
} from '@smartlead/shared-constants';
import type {
  BusinessSummary,
  CampaignDetail,
  CampaignDto,
  ScoringFactor,
} from '@smartlead/shared-types';
import { Prisma } from '../../generated/prisma/client';
import { PrismaService } from '../../database/prisma.service';
import { AuditService } from '../../common/services/audit.service';
import { toApiLeadStatus } from '../businesses/businesses.service';
import type {
  AddCampaignBusinessesDto,
  CreateCampaignDto,
  UpdateCampaignDto,
} from './dto/campaign.dto';

const BUSINESS_SUMMARY_SELECT = {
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
  leadScores: {
    where: { isCurrent: true },
    orderBy: { calculatedAt: 'desc' as const },
    take: 1,
  },
  _count: { select: { opportunities: true, contacts: true, sources: true } },
} satisfies Prisma.BusinessSelect;

type BusinessSummaryRow = Prisma.BusinessGetPayload<{
  select: typeof BUSINESS_SUMMARY_SELECT;
}>;

@Injectable()
export class CampaignsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  async list(): Promise<CampaignDto[]> {
    const campaigns = await this.prisma.campaign.findMany({
      orderBy: { updatedAt: 'desc' },
      include: {
        businesses: {
          select: {
            business: {
              select: {
                id: true,
                leadStatus: true,
                _count: { select: { proposals: true } },
              },
            },
          },
        },
      },
    });
    return campaigns.map((campaign) => this.mapCampaign(campaign));
  }

  async getById(id: string): Promise<CampaignDetail> {
    const campaign = await this.prisma.campaign.findUnique({
      where: { id },
      include: {
        businesses: {
          orderBy: { addedAt: 'desc' },
          select: {
            addedAt: true,
            business: { select: BUSINESS_SUMMARY_SELECT },
          },
        },
      },
    });
    if (!campaign) {
      throw new NotFoundException('Campaña no encontrada');
    }
    const statsCampaign = await this.prisma.campaign.findUnique({
      where: { id },
      include: {
        businesses: {
          select: {
            business: {
              select: {
                id: true,
                leadStatus: true,
                _count: { select: { proposals: true } },
              },
            },
          },
        },
      },
    });
    const base = this.mapCampaign(statsCampaign ?? campaign);
    return {
      ...base,
      businesses: campaign.businesses.map((link) => ({
        businessId: link.business.id,
        addedAt: link.addedAt.toISOString(),
        business: this.mapBusinessSummary(link.business),
      })),
    };
  }

  async create(actorId: string, dto: CreateCampaignDto): Promise<CampaignDetail> {
    const name = dto.name.trim();
    const campaign = await this.prisma.campaign.create({
      data: {
        name,
        description: dto.description?.trim() || null,
        status: dto.status ?? 'DRAFT',
        filter: (dto.filter ?? undefined) as
          | Prisma.InputJsonValue
          | undefined,
        createdById: actorId,
      },
    });
    if (dto.businessIds?.length) {
      await this.linkBusinesses(campaign.id, dto.businessIds);
    }
    await this.audit.log(actorId, 'campaign.created', 'Campaign', campaign.id, {
      name,
      businessIds: dto.businessIds?.length ?? 0,
    });
    return this.getById(campaign.id);
  }

  async update(
    actorId: string,
    id: string,
    dto: UpdateCampaignDto,
  ): Promise<CampaignDetail> {
    await this.ensureExists(id);
    await this.prisma.campaign.update({
      where: { id },
      data: {
        ...(dto.name !== undefined ? { name: dto.name.trim() } : {}),
        ...(dto.description !== undefined
          ? { description: dto.description?.trim() || null }
          : {}),
        ...(dto.status !== undefined ? { status: dto.status } : {}),
        ...(dto.filter !== undefined
          ? {
              filter:
                dto.filter === null
                  ? Prisma.DbNull
                  : (dto.filter as Prisma.InputJsonValue),
            }
          : {}),
      },
    });
    await this.audit.log(actorId, 'campaign.updated', 'Campaign', id, {
      fields: Object.keys(dto),
    });
    return this.getById(id);
  }

  async remove(actorId: string, id: string): Promise<{ ok: true }> {
    const existing = await this.ensureExists(id);
    await this.prisma.campaign.delete({ where: { id } });
    await this.audit.log(actorId, 'campaign.deleted', 'Campaign', id, {
      name: existing.name,
    });
    return { ok: true };
  }

  async addBusinesses(
    actorId: string,
    id: string,
    dto: AddCampaignBusinessesDto,
  ): Promise<CampaignDetail> {
    await this.ensureExists(id);
    const ids = new Set<string>(dto.businessIds ?? []);
    if (dto.applyFilter || dto.filter) {
      const filter = dto.filter ?? (await this.getFilter(id));
      const matched = await this.resolveFilterBusinessIds(filter);
      for (const businessId of matched) ids.add(businessId);
    }
    if (ids.size === 0) {
      throw new BadRequestException(
        'Indica negocios o un filtro que coincida con prospectos',
      );
    }
    const linked = await this.linkBusinesses(id, Array.from(ids));
    await this.audit.log(actorId, 'campaign.businesses_added', 'Campaign', id, {
      requested: ids.size,
      linked,
    });
    return this.getById(id);
  }

  async removeBusiness(
    actorId: string,
    id: string,
    businessId: string,
  ): Promise<CampaignDetail> {
    await this.ensureExists(id);
    const link = await this.prisma.campaignBusiness.findUnique({
      where: { campaignId_businessId: { campaignId: id, businessId } },
    });
    if (!link) {
      throw new NotFoundException('El negocio no pertenece a la campaña');
    }
    await this.prisma.campaignBusiness.delete({
      where: { campaignId_businessId: { campaignId: id, businessId } },
    });
    await this.audit.log(
      actorId,
      'campaign.business_removed',
      'Campaign',
      id,
      { businessId },
    );
    return this.getById(id);
  }

  private async ensureExists(id: string) {
    const campaign = await this.prisma.campaign.findUnique({ where: { id } });
    if (!campaign) {
      throw new NotFoundException('Campaña no encontrada');
    }
    return campaign;
  }

  private async getFilter(id: string): Promise<Record<string, unknown>> {
    const campaign = await this.prisma.campaign.findUnique({
      where: { id },
      select: { filter: true },
    });
    return (campaign?.filter as Record<string, unknown> | null) ?? {};
  }

  private async linkBusinesses(
    campaignId: string,
    businessIds: string[],
  ): Promise<number> {
    const unique = Array.from(new Set(businessIds)).filter(Boolean);
    if (unique.length === 0) return 0;
    const existing = await this.prisma.business.findMany({
      where: { id: { in: unique } },
      select: { id: true },
    });
    if (existing.length === 0) return 0;
    const result = await this.prisma.campaignBusiness.createMany({
      data: existing.map((business) => ({
        campaignId,
        businessId: business.id,
      })),
      skipDuplicates: true,
    });
    return result.count;
  }

  private async resolveFilterBusinessIds(
    filter: Record<string, unknown> | null | undefined,
  ): Promise<string[]> {
    const where: Prisma.BusinessWhereInput = {};
    if (!filter) return [];
    if (typeof filter.status === 'string' && filter.status in LEAD_STATUS_TO_PRISMA) {
      where.leadStatus = LEAD_STATUS_TO_PRISMA[
        filter.status as LeadStatus
      ] as Prisma.BusinessWhereInput['leadStatus'];
    }
    if (typeof filter.leadStatus === 'string' && filter.leadStatus in LEAD_STATUS_TO_PRISMA) {
      where.leadStatus = LEAD_STATUS_TO_PRISMA[
        filter.leadStatus as LeadStatus
      ] as Prisma.BusinessWhereInput['leadStatus'];
    }
    if (typeof filter.categoryId === 'string' && filter.categoryId) {
      where.categoryId = filter.categoryId;
    }
    if (typeof filter.city === 'string' && filter.city.trim()) {
      where.locations = {
        some: { city: { contains: filter.city.trim(), mode: 'insensitive' } },
      };
    }
    if (typeof filter.department === 'string' && filter.department.trim()) {
      where.locations = {
        ...(where.locations as Prisma.BusinessLocationListRelationFilter),
        some: {
          ...((where.locations as { some?: Prisma.BusinessLocationWhereInput })
            ?.some ?? {}),
          department: {
            contains: filter.department.trim(),
            mode: 'insensitive',
          },
        },
      };
    }
    if (filter.hasWebsite === true) where.website = { not: null };
    if (filter.hasWebsite === false) where.website = null;
    if (filter.hasContact === true) where.contacts = { some: {} };
    if (filter.hasContact === false) where.contacts = { none: {} };
    const scoreFilter: Prisma.IntFilter = {};
    if (typeof filter.scoreMin === 'number') scoreFilter.gte = filter.scoreMin;
    if (typeof filter.scoreMax === 'number') scoreFilter.lte = filter.scoreMax;
    if (Object.keys(scoreFilter).length > 0) {
      where.leadScores = { some: { isCurrent: true, score: scoreFilter } };
    }
    if (typeof filter.q === 'string' && filter.q.trim()) {
      const q = filter.q.trim();
      where.OR = [
        { name: { contains: q, mode: 'insensitive' } },
        { domain: { contains: q, mode: 'insensitive' } },
      ];
    }
    const rows = await this.prisma.business.findMany({
      where,
      select: { id: true },
      take: 1000,
      orderBy: { updatedAt: 'desc' },
    });
    return rows.map((row) => row.id);
  }

  private mapCampaign(campaign: {
    id: string;
    name: string;
    description: string | null;
    status: string;
    filter: Prisma.JsonValue | null;
    createdById: string | null;
    createdAt: Date;
    updatedAt: Date;
    businesses: Array<{
      business: {
        id: string;
        leadStatus: string;
        _count: { proposals: number };
      };
    }>;
  }): CampaignDto {
    const byLeadStatus: Record<string, number> = {};
    let contacted = 0;
    let responded = 0;
    let proposals = 0;
    let customers = 0;
    for (const link of campaign.businesses) {
      const status = toApiLeadStatus(link.business.leadStatus);
      byLeadStatus[status] = (byLeadStatus[status] ?? 0) + 1;
      if (
        [
          'contacted',
          'responded',
          'meeting',
          'proposal_sent',
          'customer',
          'not_interested',
        ].includes(status)
      ) {
        contacted += 1;
      }
      if (['responded', 'meeting', 'proposal_sent', 'customer'].includes(status)) {
        responded += 1;
      }
      if (status === 'customer') customers += 1;
      proposals += link.business._count.proposals;
    }
    return {
      id: campaign.id,
      name: campaign.name,
      description: campaign.description,
      status: campaign.status as CampaignDto['status'],
      filter: campaign.filter as CampaignDto['filter'],
      createdById: campaign.createdById,
      createdAt: campaign.createdAt.toISOString(),
      updatedAt: campaign.updatedAt.toISOString(),
      businessesCount: campaign.businesses.length,
      statistics: {
        total: campaign.businesses.length,
        byLeadStatus,
        contacted,
        responded,
        proposals,
        customers,
      },
    };
  }

  private mapBusinessSummary(row: BusinessSummaryRow): BusinessSummary {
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
      currentScore: score
        ? {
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
          }
        : null,
      opportunitiesCount: row._count.opportunities,
      contactsCount: row._count.contacts,
      sourcesCount: row._count.sources,
      createdAt: row.createdAt.toISOString(),
      updatedAt: row.updatedAt.toISOString(),
    };
  }
}
