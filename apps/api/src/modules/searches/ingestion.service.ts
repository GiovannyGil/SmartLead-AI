import { Injectable, Logger } from '@nestjs/common';
import type { DiscoveredBusiness } from '@smartlead/shared-types';
import type { Prisma } from '../../generated/prisma/client';
import { PrismaService } from '../../database/prisma.service';
import { DeduplicationService } from '../../common/services/deduplication.service';
import {
  fingerprintBusiness,
  normalizeBusinessName,
  normalizeDomain,
  normalizeEmail,
  normalizePhone,
  normalizeSuppressionValue,
  normalizeText,
  normalizeWebsite,
} from '../../common/utils/normalization';
import { slugifyText } from '../../common/utils/slug';

export interface IngestionOutcome {
  created: number;
  merged: number;
  skipped: number;
  errors: Array<{ name: string; error: string }>;
}

/**
 * Normaliza los registros descubiertos y los integra sin duplicar:
 * si existe un duplicado probable se enriquece el negocio existente y se
 * agrega la nueva fuente; nunca se sobrescriben datos ya verificados.
 */
@Injectable()
export class IngestionService {
  private readonly logger = new Logger(IngestionService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly dedup: DeduplicationService,
  ) {}

  async ingest(
    items: DiscoveredBusiness[],
  ): Promise<IngestionOutcome> {
    const outcome: IngestionOutcome = {
      created: 0,
      merged: 0,
      skipped: 0,
      errors: [],
    };
    for (const item of items) {
      try {
        const result = await this.ingestOne(item);
        outcome[result] += 1;
      } catch (error) {
        outcome.skipped += 1;
        outcome.errors.push({
          name: item.name,
          error: error instanceof Error ? error.message : String(error),
        });
      }
    }
    return outcome;
  }

  private async ingestOne(
    item: DiscoveredBusiness,
  ): Promise<'created' | 'merged' | 'skipped'> {
    const name = item.name?.trim();
    if (!name) {
      return 'skipped';
    }
    const website = normalizeWebsite(item.website);
    const domain = normalizeDomain(item.website);
    const email = normalizeEmail(item.email);
    const phone = normalizePhone(item.phone);
    const city = item.city?.trim() || null;
    const department = item.department?.trim() || null;
    const country = item.country?.trim() || 'Colombia';
    const addressLine = item.addressLine?.trim() || null;
    const description = item.description?.trim() || null;

    const [phoneSuppressed, emailSuppressed, domainSuppressed] =
      await Promise.all([
        phone ? this.isSuppressed('PHONE', phone) : Promise.resolve(false),
        email ? this.isSuppressed('EMAIL', email) : Promise.resolve(false),
        domain ? this.isSuppressed('DOMAIN', domain) : Promise.resolve(false),
      ]);

    const duplicate = await this.dedup.findBestDuplicate({
      name,
      domain,
      phones: [phone],
      emails: [email],
      city,
      addressLine,
    });

    if (duplicate) {
      await this.enrichExisting(duplicate.id, {
        item,
        name,
        description,
        website,
        domain,
        email,
        phone,
        city,
        department,
        country,
        addressLine,
        suppressContact: phoneSuppressed || emailSuppressed || domainSuppressed,
      });
      return 'merged';
    }

    const categoryId = await this.resolveCategoryId(item.categoryName);
    await this.prisma.business.create({
      data: {
        name,
        normalizedName: normalizeBusinessName(name),
        description,
        website,
        domain,
        leadStatus: 'NEW',
        dedupFingerprint: fingerprintBusiness(name, city),
        categoryId,
        locations: {
          create: {
            addressLine,
            city,
            department,
            country,
            latitude: item.latitude ?? null,
            longitude: item.longitude ?? null,
            isPrimary: true,
          },
        },
        sources: {
          create: {
            sourceType: item.sourceType,
            provider: item.provider ?? null,
            sourceUrl: item.sourceUrl ?? null,
            externalId: item.externalId ?? null,
            rawData: this.toJson(item.rawData),
            notes: item.notes ?? null,
          },
        },
        contacts:
          (email || phone) && !(phoneSuppressed || emailSuppressed)
            ? {
                create: {
                  name: null,
                  email: emailSuppressed ? null : email,
                  phone: phoneSuppressed ? null : phone,
                  type: email ? 'EMAIL' : 'PHONE',
                  isPrimary: true,
                  verificationStatus: 'UNVERIFIED',
                  notes: item.notes ?? null,
                  sources: {
                    create: {
                      sourceType: item.sourceType,
                      provider: item.provider ?? null,
                      sourceUrl: item.sourceUrl ?? null,
                      usageRestrictions:
                        item.usageRestrictions ??
                        'Dato público obtenido de fuente autorizada. Verificar base legal y consentimiento antes de contactar.',
                      notes: item.notes ?? null,
                    },
                  },
                },
              }
            : undefined,
      },
    });
    return 'created';
  }

  private async enrichExisting(
    businessId: string,
    payload: {
      item: DiscoveredBusiness;
      name: string;
      description: string | null;
      website: string | null;
      domain: string | null;
      email: string | null;
      phone: string | null;
      city: string | null;
      department: string | null;
      country: string;
      addressLine: string | null;
      suppressContact: boolean;
    },
  ): Promise<void> {
    const existing = await this.prisma.business.findUnique({
      where: { id: businessId },
      include: { locations: { orderBy: [{ isPrimary: 'desc' }, { createdAt: 'asc' }] } },
    });
    if (!existing) {
      throw new Error('Negocio duplicado no encontrado durante la fusión');
    }
    const updates: Prisma.BusinessUpdateInput = {};
    if (!existing.description && payload.description) {
      updates.description = payload.description;
    }
    if (!existing.website && payload.website) {
      updates.website = payload.website;
      updates.domain = payload.domain;
    }
    if (Object.keys(updates).length > 0) {
      await this.prisma.business.update({ where: { id: businessId }, data: updates });
    }

    const primaryLocation = existing.locations[0];
    if (!primaryLocation && (payload.city || payload.addressLine)) {
      await this.prisma.businessLocation.create({
        data: {
          businessId,
          city: payload.city,
          department: payload.department,
          country: payload.country,
          addressLine: payload.addressLine,
          latitude: payload.item.latitude ?? null,
          longitude: payload.item.longitude ?? null,
          isPrimary: true,
        },
      });
    } else if (primaryLocation) {
      const locationUpdates: Prisma.BusinessLocationUpdateInput = {};
      if (!primaryLocation.city && payload.city) locationUpdates.city = payload.city;
      if (!primaryLocation.department && payload.department) {
        locationUpdates.department = payload.department;
      }
      if (!primaryLocation.addressLine && payload.addressLine) {
        locationUpdates.addressLine = payload.addressLine;
      }
      if (primaryLocation.latitude === null && payload.item.latitude != null) {
        locationUpdates.latitude = payload.item.latitude;
      }
      if (primaryLocation.longitude === null && payload.item.longitude != null) {
        locationUpdates.longitude = payload.item.longitude;
      }
      if (Object.keys(locationUpdates).length > 0) {
        await this.prisma.businessLocation.update({
          where: { id: primaryLocation.id },
          data: locationUpdates,
        });
      }
    }

    const sourceExists = await this.prisma.businessSource.findFirst({
      where: {
        businessId,
        sourceType: payload.item.sourceType,
        provider: payload.item.provider ?? null,
        ...(payload.item.sourceUrl
          ? { sourceUrl: payload.item.sourceUrl }
          : {}),
        ...(payload.item.externalId
          ? { externalId: payload.item.externalId }
          : {}),
      },
      select: { id: true },
    });
    if (!sourceExists) {
      await this.prisma.businessSource.create({
        data: {
          businessId,
          sourceType: payload.item.sourceType,
          provider: payload.item.provider ?? null,
          sourceUrl: payload.item.sourceUrl ?? null,
          externalId: payload.item.externalId ?? null,
          rawData: this.toJson(payload.item.rawData),
          notes: payload.item.notes ?? null,
        },
      });
    }

    if (payload.suppressContact) {
      return;
    }
    const contacts = await this.prisma.contact.findMany({
      where: { businessId },
      select: { id: true, email: true, phone: true },
    });
    const normalizedEmails = new Set(
      contacts.map((contact) => normalizeEmail(contact.email)).filter(Boolean),
    );
    const normalizedPhones = new Set(
      contacts.map((contact) => normalizePhone(contact.phone)).filter(Boolean),
    );
    const newEmail =
      payload.email && !normalizedEmails.has(payload.email) ? payload.email : null;
    const newPhone =
      payload.phone && !normalizedPhones.has(payload.phone) ? payload.phone : null;
    if (newEmail || newPhone) {
      await this.prisma.contact.create({
        data: {
          businessId,
          email: newEmail,
          phone: newPhone,
          type: newEmail ? 'EMAIL' : 'PHONE',
          verificationStatus: 'UNVERIFIED',
          isPrimary: contacts.length === 0,
          notes: payload.item.notes ?? null,
          sources: {
            create: {
              sourceType: payload.item.sourceType,
              provider: payload.item.provider ?? null,
              sourceUrl: payload.item.sourceUrl ?? null,
              usageRestrictions:
                payload.item.usageRestrictions ??
                'Dato público obtenido de fuente autorizada. Verificar base legal antes de contactar.',
              notes: payload.item.notes ?? null,
            },
          },
        },
      });
    }
  }

  private async resolveCategoryId(
    categoryName: string | null | undefined,
  ): Promise<string | null> {
    if (!categoryName?.trim()) return null;
    const normalized = normalizeText(categoryName);
    const slug = slugifyText(categoryName);
    const category = await this.prisma.businessCategory.findFirst({
      where: {
        isActive: true,
        OR: [
          { slug },
          { name: { equals: categoryName.trim(), mode: 'insensitive' } },
        ],
      },
      select: { id: true, name: true },
    });
    if (category) return category.id;
    if (!normalized) return null;
    const all = await this.prisma.businessCategory.findMany({
      where: { isActive: true },
      select: { id: true, name: true },
    });
    return (
      all.find((item) => normalizeText(item.name) === normalized)?.id ?? null
    );
  }

  private async isSuppressed(
    type: 'EMAIL' | 'PHONE' | 'DOMAIN',
    value: string,
  ): Promise<boolean> {
    const normalizedValue = normalizeSuppressionValue(type, value);
    const match = await this.prisma.suppressionRecord.findFirst({
      where: { type, normalizedValue, isActive: true },
      select: { id: true },
    });
    return Boolean(match);
  }

  private toJson(value: unknown): Prisma.InputJsonValue | undefined {
    if (value === undefined || value === null) return undefined;
    return JSON.parse(JSON.stringify(value)) as Prisma.InputJsonValue;
  }
}
