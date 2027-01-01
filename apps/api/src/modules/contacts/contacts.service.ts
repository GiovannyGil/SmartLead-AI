import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import type {
  ContactDto,
  PaginatedResponse,
  SourceType,
} from '@smartlead/shared-types';
import type { Prisma } from '../../generated/prisma/client';
import { PrismaService } from '../../database/prisma.service';
import { AuditService } from '../../common/services/audit.service';
import {
  normalizeDomain,
  normalizeEmail,
  normalizePhone,
  normalizeSuppressionValue,
} from '../../common/utils/normalization';
import { normalizePagination, paginated } from '../../common/utils/pagination';
import type {
  ContactInputDto,
  ContactListQueryDto,
  UpdateContactDto,
} from './dto/contact.dto';
import { toApiLeadStatus } from '../businesses/businesses.service';

const CONTACT_INCLUDE = {
  business: { select: { id: true, name: true, leadStatus: true, domain: true } },
  sources: { orderBy: { collectedAt: 'desc' as const } },
} satisfies Prisma.ContactInclude;

type ContactRow = Prisma.ContactGetPayload<{ include: typeof CONTACT_INCLUDE }>;

@Injectable()
export class ContactsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  async list(
    query: ContactListQueryDto,
  ): Promise<PaginatedResponse<ContactDto>> {
    const { page, pageSize, skip, take } = normalizePagination(
      query.page,
      query.pageSize,
    );
    const where: Prisma.ContactWhereInput = {};
    if (query.businessId) where.businessId = query.businessId;
    if (query.type) where.type = query.type;
    if (query.verificationStatus) {
      where.verificationStatus = query.verificationStatus;
    }
    if (query.q?.trim()) {
      const q = query.q.trim();
      where.OR = [
        { name: { contains: q, mode: 'insensitive' } },
        { email: { contains: q, mode: 'insensitive' } },
        { phone: { contains: q, mode: 'insensitive' } },
        { business: { name: { contains: q, mode: 'insensitive' } } },
      ];
    }
    const suppressedSet = await this.loadSuppressions();
    if (query.suppressed === 'true' || query.suppressed === 'false') {
      const all = await this.prisma.contact.findMany({
        where,
        include: CONTACT_INCLUDE,
        orderBy: [{ isPrimary: 'desc' }, { createdAt: 'desc' }],
      });
      const filtered = all.filter((contact) => {
        const isSuppressed = this.isSuppressed(contact, suppressedSet);
        return query.suppressed === 'true' ? isSuppressed : !isSuppressed;
      });
      return paginated(
        filtered
          .slice(skip, skip + take)
          .map((contact) => this.map(contact, suppressedSet)),
        filtered.length,
        page,
        pageSize,
      );
    }
    const [rows, total] = await Promise.all([
      this.prisma.contact.findMany({
        where,
        include: CONTACT_INCLUDE,
        orderBy: [{ isPrimary: 'desc' }, { createdAt: 'desc' }],
        skip,
        take,
      }),
      this.prisma.contact.count({ where }),
    ]);
    return paginated(
      rows.map((contact) => this.map(contact, suppressedSet)),
      total,
      page,
      pageSize,
    );
  }

  async listByBusiness(businessId: string): Promise<ContactDto[]> {
    await this.requireBusiness(businessId);
    const suppressedSet = await this.loadSuppressions();
    const rows = await this.prisma.contact.findMany({
      where: { businessId },
      include: CONTACT_INCLUDE,
      orderBy: [{ isPrimary: 'desc' }, { createdAt: 'desc' }],
    });
    return rows.map((contact) => this.map(contact, suppressedSet));
  }

  async create(
    actorId: string,
    businessId: string | null,
    dto: ContactInputDto,
  ): Promise<ContactDto> {
    const resolvedBusinessId = businessId ?? dto.businessId ?? null;
    if (!resolvedBusinessId) {
      throw new BadRequestException('Debes indicar el negocio del contacto');
    }
    const business = await this.requireBusiness(resolvedBusinessId);
    const email = normalizeEmail(dto.email);
    if (dto.email && !email) {
      throw new BadRequestException('El correo electrónico no es válido');
    }
    const phone = normalizePhone(dto.phone);
    if (dto.phone && !phone) {
      throw new BadRequestException('El teléfono no es válido');
    }
    if (!email && !phone && !dto.name?.trim()) {
      throw new BadRequestException(
        'El contacto debe tener al menos nombre, correo o teléfono',
      );
    }
    const type =
      dto.type ?? (email ? 'EMAIL' : phone ? 'PHONE' : 'OTHER');
    const count = await this.prisma.contact.count({
      where: { businessId: resolvedBusinessId },
    });
    const isPrimary = dto.isPrimary === true || count === 0;
    const created = await this.prisma.$transaction(async (tx) => {
      if (isPrimary) {
        await tx.contact.updateMany({
          where: { businessId: resolvedBusinessId, isPrimary: true },
          data: { isPrimary: false },
        });
      }
      return tx.contact.create({
        data: {
          businessId: resolvedBusinessId,
          name: dto.name?.trim() || null,
          role: dto.role?.trim() || null,
          email,
          phone,
          type,
          verificationStatus: dto.verificationStatus ?? 'UNVERIFIED',
          isPrimary,
          notes: dto.notes?.trim() || null,
          sources: dto.source
            ? {
                create: {
                  sourceType: (dto.source.sourceType ?? 'MANUAL') as SourceType,
                  provider: dto.source.provider?.trim() || 'Carga manual',
                  sourceUrl: dto.source.sourceUrl?.trim() || null,
                  usageRestrictions:
                    dto.source.usageRestrictions?.trim() ||
                    'Contacto registrado manualmente. Verificar base legal y consentimiento antes de contactar.',
                  notes: dto.source.notes?.trim() || null,
                },
              }
            : undefined,
        },
        include: CONTACT_INCLUDE,
      });
    });
    await this.audit.log(actorId, 'contact.created', 'Contact', created.id, {
      businessId: resolvedBusinessId,
      type,
    });
    const suppressedSet = await this.loadSuppressions();
    const dtoMapped = this.map(created, suppressedSet);
    if (business.leadStatus !== 'CUSTOMER' && business.leadStatus !== 'DISCARDED') {
      // Sin cambios de estado automaticos al crear un contacto.
    }
    return dtoMapped;
  }

  async update(
    actorId: string,
    id: string,
    dto: UpdateContactDto,
  ): Promise<ContactDto> {
    const existing = await this.prisma.contact.findUnique({ where: { id } });
    if (!existing) {
      throw new NotFoundException('Contacto no encontrado');
    }
    const data: Prisma.ContactUpdateInput = {};
    if (dto.name !== undefined) data.name = dto.name?.trim() || null;
    if (dto.role !== undefined) data.role = dto.role?.trim() || null;
    if (dto.email !== undefined) {
      const email = normalizeEmail(dto.email);
      if (dto.email && !email) {
        throw new BadRequestException('El correo electrónico no es válido');
      }
      data.email = email;
    }
    if (dto.phone !== undefined) {
      const phone = normalizePhone(dto.phone);
      if (dto.phone && !phone) {
        throw new BadRequestException('El teléfono no es válido');
      }
      data.phone = phone;
    }
    if (dto.type !== undefined) data.type = dto.type;
    if (dto.verificationStatus !== undefined) {
      data.verificationStatus = dto.verificationStatus;
    }
    if (dto.notes !== undefined) data.notes = dto.notes?.trim() || null;
    if (dto.isPrimary === true) {
      await this.prisma.contact.updateMany({
        where: { businessId: existing.businessId, isPrimary: true, id: { not: id } },
        data: { isPrimary: false },
      });
      data.isPrimary = true;
    } else if (dto.isPrimary === false) {
      data.isPrimary = false;
    }
    const updated = await this.prisma.contact.update({
      where: { id },
      data,
      include: CONTACT_INCLUDE,
    });
    await this.audit.log(actorId, 'contact.updated', 'Contact', id, {
      fields: Object.keys(dto),
    });
    const suppressedSet = await this.loadSuppressions();
    return this.map(updated, suppressedSet);
  }

  async remove(actorId: string, id: string): Promise<{ ok: true }> {
    const existing = await this.prisma.contact.findUnique({ where: { id } });
    if (!existing) {
      throw new NotFoundException('Contacto no encontrado');
    }
    await this.prisma.contact.delete({ where: { id } });
    await this.audit.log(actorId, 'contact.deleted', 'Contact', id, {
      businessId: existing.businessId,
    });
    return { ok: true };
  }

  async getSuppressionStatus(id: string): Promise<{
    contact: ContactDto;
  }> {
    const suppressedSet = await this.loadSuppressions();
    const contact = await this.prisma.contact.findUnique({
      where: { id },
      include: CONTACT_INCLUDE,
    });
    if (!contact) {
      throw new NotFoundException('Contacto no encontrado');
    }
    return { contact: this.map(contact, suppressedSet) };
  }

  async loadSuppressions(): Promise<Set<string>> {
    const rows = await this.prisma.suppressionRecord.findMany({
      where: { isActive: true },
      select: { type: true, normalizedValue: true },
    });
    return new Set(rows.map((row) => `${row.type}:${row.normalizedValue}`));
  }

  isSuppressed(
    contact: {
      id: string;
      businessId: string;
      email: string | null;
      phone: string | null;
      business?: { domain?: string | null } | null;
    },
    suppressedSet: Set<string>,
  ): boolean {
    if (suppressedSet.has(`CONTACT:${contact.id}`)) return true;
    if (suppressedSet.has(`BUSINESS:${contact.businessId}`)) return true;
    if (contact.email) {
      const email = normalizeSuppressionValue('EMAIL', contact.email);
      if (suppressedSet.has(`EMAIL:${email}`)) return true;
      const domain = normalizeDomain(contact.email);
      if (domain && suppressedSet.has(`DOMAIN:${domain}`)) return true;
    }
    if (contact.phone) {
      const phone = normalizeSuppressionValue('PHONE', contact.phone);
      if (suppressedSet.has(`PHONE:${phone}`)) return true;
    }
    return false;
  }

  private async requireBusiness(businessId: string) {
    const business = await this.prisma.business.findUnique({
      where: { id: businessId },
      select: { id: true, leadStatus: true, domain: true },
    });
    if (!business) {
      throw new NotFoundException('Negocio no encontrado');
    }
    return business;
  }

  private map(contact: ContactRow, suppressedSet: Set<string>): ContactDto {
    const business = contact.business
      ? {
          id: contact.business.id,
          name: contact.business.name,
          leadStatus: toApiLeadStatus(contact.business.leadStatus),
        }
      : undefined;
    return {
      id: contact.id,
      businessId: contact.businessId,
      ...(business ? { business } : {}),
      name: contact.name,
      role: contact.role,
      email: contact.email,
      phone: contact.phone,
      type: contact.type,
      verificationStatus: contact.verificationStatus,
      isPrimary: contact.isPrimary,
      notes: contact.notes,
      suppressed: this.isSuppressed(contact, suppressedSet),
      sources: contact.sources.map((source) => ({
        id: source.id,
        sourceType: source.sourceType,
        provider: source.provider,
        sourceUrl: source.sourceUrl,
        usageRestrictions: source.usageRestrictions,
        notes: source.notes,
        collectedAt: source.collectedAt.toISOString(),
      })),
      createdAt: contact.createdAt.toISOString(),
      updatedAt: contact.updatedAt.toISOString(),
    };
  }
}
