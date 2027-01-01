import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../database/prisma.service';
import {
  fingerprintBusiness,
  normalizeAddress,
  normalizeBusinessName,
  normalizeDomain,
  normalizeEmail,
  normalizePhone,
  tokenSimilarity,
} from '../utils/normalization';

export interface DuplicateCandidate {
  name: string;
  domain?: string | null;
  phones?: Array<string | null | undefined>;
  emails?: Array<string | null | undefined>;
  city?: string | null;
  addressLine?: string | null;
}

export interface DuplicateComparison {
  id: string;
  name: string;
  score: number;
  reasons: string[];
}

export interface DuplicateScoreResult {
  score: number;
  reasons: string[];
}

/**
 * Compara dos fichas de negocio usando senales verificables (dominio,
 * telefono, correo, nombre y direccion). No elimina registros: solo calcula
 * una confianza de posible duplicado.
 */
export function scoreBusinessDuplicate(
  candidate: DuplicateCandidate,
  existing: DuplicateCandidate,
): DuplicateScoreResult {
  let score = 0;
  const reasons: string[] = [];

  const candidateDomain = normalizeDomain(candidate.domain);
  const existingDomain = normalizeDomain(existing.domain);
  if (candidateDomain && existingDomain && candidateDomain === existingDomain) {
    score += 0.6;
    reasons.push('Dominio web coincidente');
  }

  const existingPhones = new Set(
    (existing.phones ?? [])
      .map((phone) => normalizePhone(phone))
      .filter((phone): phone is string => Boolean(phone)),
  );
  if (
    (candidate.phones ?? []).some((phone) => {
      const normalized = normalizePhone(phone);
      return normalized ? existingPhones.has(normalized) : false;
    })
  ) {
    score += 0.5;
    reasons.push('Teléfono coincidente');
  }

  const existingEmails = new Set(
    (existing.emails ?? [])
      .map((email) => normalizeEmail(email))
      .filter((email): email is string => Boolean(email)),
  );
  if (
    (candidate.emails ?? []).some((email) => {
      const normalized = normalizeEmail(email);
      return normalized ? existingEmails.has(normalized) : false;
    })
  ) {
    score += 0.45;
    reasons.push('Correo electrónico coincidente');
  }

  const nameSimilarity = tokenSimilarity(candidate.name, existing.name);
  if (nameSimilarity >= 0.9) {
    score += 0.55;
    reasons.push('Nombre comercial muy similar');
  } else if (nameSimilarity >= 0.75) {
    score += 0.35;
    reasons.push('Nombre comercial similar');
  } else if (nameSimilarity >= 0.6) {
    score += 0.15;
    reasons.push('Nombre comercial parcialmente similar');
  }

  const candidateCity = normalizeBusinessName(candidate.city ?? '');
  const existingCity = normalizeBusinessName(existing.city ?? '');
  if (candidateCity && existingCity && candidateCity === existingCity) {
    score += 0.15;
    reasons.push('Misma ciudad');
  }

  const addressSimilarity = tokenSimilarity(
    normalizeAddress(candidate.addressLine),
    normalizeAddress(existing.addressLine),
  );
  if (addressSimilarity >= 0.65) {
    score += 0.2;
    reasons.push('Dirección similar');
  }

  return { score: Math.min(1, Math.round(score * 100) / 100), reasons };
}

const DUPLICATE_THRESHOLD = 0.7;

@Injectable()
export class DeduplicationService {
  constructor(private readonly prisma: PrismaService) {}

  async findBestDuplicate(
    candidate: DuplicateCandidate,
    excludeBusinessId?: string,
  ): Promise<DuplicateComparison | null> {
    const normalizedName = normalizeBusinessName(candidate.name);
    const domain = normalizeDomain(candidate.domain);
    const city = candidate.city ?? '';
    const fingerprint = fingerprintBusiness(candidate.name, city);
    const primaryToken = normalizedName
      .split(' ')
      .find((token) => token.length >= 4);

    const orConditions: Array<Record<string, unknown>> = [];
    if (domain) orConditions.push({ domain });
    if (fingerprint) orConditions.push({ dedupFingerprint: fingerprint });
    if (normalizedName) {
      orConditions.push({ normalizedName });
    }
    if (primaryToken) {
      orConditions.push({ normalizedName: { contains: primaryToken } });
    }
    if (orConditions.length === 0) {
      return null;
    }

    const rows = await this.prisma.business.findMany({
      where: {
        ...(excludeBusinessId ? { id: { not: excludeBusinessId } } : {}),
        OR: orConditions,
      },
      select: {
        id: true,
        name: true,
        domain: true,
        locations: {
          select: { city: true, addressLine: true },
          orderBy: [{ isPrimary: 'desc' }, { createdAt: 'asc' }],
        },
        contacts: { select: { phone: true, email: true } },
      },
      take: 60,
      orderBy: { updatedAt: 'desc' },
    });

    let best: DuplicateComparison | null = null;
    for (const row of rows) {
      const primaryLocation = row.locations[0];
      const result = scoreBusinessDuplicate(candidate, {
        name: row.name,
        domain: row.domain,
        phones: row.contacts.map((contact) => contact.phone),
        emails: row.contacts.map((contact) => contact.email),
        city: primaryLocation?.city ?? null,
        addressLine: primaryLocation?.addressLine ?? null,
      });
      if (
        result.score >= DUPLICATE_THRESHOLD &&
        (!best || result.score > best.score)
      ) {
        best = {
          id: row.id,
          name: row.name,
          score: result.score,
          reasons: result.reasons,
        };
      }
    }
    return best;
  }
}
