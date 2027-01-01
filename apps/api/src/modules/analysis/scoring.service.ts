import { Injectable, NotFoundException } from '@nestjs/common';
import type {
  LeadScoreDto,
  MlReadinessResponse,
  ScoreResult,
  ScoringFactor,
  ScoringWeights,
} from '@smartlead/shared-types';
import type { Prisma } from '../../generated/prisma/client';
import { PrismaService } from '../../database/prisma.service';
import { AppSettingsService } from '../../common/services/app-settings.service';
import { WorkerClientService } from '../../common/services/worker-client.service';
import { normalizeSuppressionValue } from '../../common/utils/normalization';
import { toApiLeadStatus } from '../businesses/businesses.service';

const HIGH_POTENTIAL_STATUSES = new Set([
  'NEW',
  'PENDING_ANALYSIS',
  'ANALYZED',
  'PENDING_CONTACT',
]);

@Injectable()
export class ScoringService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly settings: AppSettingsService,
    private readonly worker: WorkerClientService,
  ) {}

  async scoreBusiness(businessId: string): Promise<LeadScoreDto> {
    const business = await this.prisma.business.findUnique({
      where: { id: businessId },
      include: {
        category: { select: { name: true } },
        locations: {
          orderBy: [{ isPrimary: 'desc' }, { createdAt: 'asc' }],
          take: 1,
        },
        sources: { select: { id: true } },
        contacts: {
          select: { email: true, phone: true, verificationStatus: true },
        },
        opportunities: {
          where: { isActive: true },
          select: {
            title: true,
            evidence: true,
            suggestedService: true,
            confidence: true,
          },
        },
        digitalPresence: {
          orderBy: { inspectedAt: 'desc' },
          take: 1,
        },
        analyses: {
          where: { status: 'COMPLETED' },
          select: { id: true },
        },
      },
    });
    if (!business) {
      throw new NotFoundException('Negocio no encontrado');
    }
    const weights = await this.settings.getScoringWeights();
    const presence = business.digitalPresence[0] ?? null;
    const contacts = await this.withSuppression(businessId, business.contacts);
    const payload = {
      business: {
        name: business.name,
        description: business.description,
        website: business.website,
        categoryName: business.category?.name ?? null,
        city: business.locations[0]?.city ?? null,
        department: business.locations[0]?.department ?? null,
        sourcesCount: business.sources.length,
        hasLocation: business.locations.length > 0,
        hasCategory: Boolean(business.categoryId),
      },
      opportunities: business.opportunities.map((opportunity) => ({
        title: opportunity.title,
        evidence: opportunity.evidence,
        suggestedService: opportunity.suggestedService,
        confidence: opportunity.confidence,
      })),
      digitalPresence: {
        present: Boolean(business.website),
        reachable: presence?.reachable ?? null,
        httpsEnabled: presence?.httpsEnabled ?? null,
        responsive: presence?.responsive ?? null,
        mobileFriendly: presence?.mobileFriendly ?? null,
        hasContactInfo: presence?.hasContactInfo ?? null,
        hasForms: presence?.hasForms ?? null,
        hasCatalog: presence?.hasCatalog ?? null,
        hasOnlineMenu: presence?.hasOnlineMenu ?? null,
        hasReservations: presence?.hasReservations ?? null,
        hasOnlineOrders: presence?.hasOnlineOrders ?? null,
        performanceScore: presence?.performanceScore ?? null,
        accessibilityScore: presence?.accessibilityScore ?? null,
      },
      contacts,
      analysesCount: business.analyses.length,
      weights,
    };
    let result: ScoreResult;
    try {
      result = await this.worker.score(payload);
    } catch (error) {
      throw error;
    }
    const sanitized = this.sanitizeResult(result);
    const saved = await this.prisma.$transaction(async (tx) => {
      await tx.leadScore.updateMany({
        where: { businessId, isCurrent: true },
        data: { isCurrent: false },
      });
      const created = await tx.leadScore.create({
        data: {
          businessId,
          score: sanitized.score,
          factors: sanitized.factors as unknown as Prisma.InputJsonValue,
          explanation: sanitized.explanation,
          isCurrent: true,
        },
      });
      if (
        sanitized.score >= weights.highPotentialThreshold &&
        HIGH_POTENTIAL_STATUSES.has(business.leadStatus)
      ) {
        await tx.business.update({
          where: { id: businessId },
          data: { leadStatus: 'HIGH_POTENTIAL' },
        });
      }
      return created;
    });
    return this.mapScore(saved);
  }

  async listScores(businessId: string): Promise<LeadScoreDto[]> {
    const business = await this.prisma.business.findUnique({
      where: { id: businessId },
      select: { id: true },
    });
    if (!business) {
      throw new NotFoundException('Negocio no encontrado');
    }
    const scores = await this.prisma.leadScore.findMany({
      where: { businessId },
      orderBy: { calculatedAt: 'desc' },
      take: 30,
    });
    return scores.map((score) => this.mapScore(score));
  }

  async getWeights(): Promise<ScoringWeights> {
    return this.settings.getScoringWeights();
  }

  async updateWeights(input: Partial<ScoringWeights>): Promise<ScoringWeights> {
    return this.settings.updateScoringWeights(input);
  }

  /** Preparacion para modelos supervisados: solo hay datos suficientes con resultados reales. */
  async getMlReadiness(): Promise<MlReadinessResponse> {
    const minimumSamples = 200;
    const [totalBusinesses, positiveOutcomes, contacted] = await Promise.all([
      this.prisma.business.count(),
      this.prisma.business.count({ where: { leadStatus: 'CUSTOMER' } }),
      this.prisma.business.count({
        where: {
          leadStatus: {
            in: [
              'CONTACTED',
              'RESPONDED',
              'MEETING',
              'PROPOSAL_SENT',
              'CUSTOMER',
              'NOT_INTERESTED',
            ],
          },
        },
      }),
    ]);
    const labeledOutcomes = contacted;
    const reasons: string[] = [];
    if (totalBusinesses < minimumSamples) {
      reasons.push(
        `Solo hay ${totalBusinesses} negocios registrados; se requieren al menos ${minimumSamples} para entrenar un modelo supervisado.`,
      );
    }
    if (labeledOutcomes < 50) {
      reasons.push(
        `Solo hay ${labeledOutcomes} negocios con resultado comercial registrado; se requieren al menos 50.`,
      );
    }
    if (positiveOutcomes < 10) {
      reasons.push(
        `Solo hay ${positiveOutcomes} clientes ganados; se requieren al menos 10 para equilibrar clases.`,
      );
    }
    if (reasons.length === 0) {
      reasons.push(
        'El volumen de datos es suficiente para iniciar una evaluación experimental; el scoring explicativo actual sigue siendo la fuente principal.',
      );
    }
    return {
      ready: totalBusinesses >= minimumSamples && labeledOutcomes >= 50 && positiveOutcomes >= 10,
      totalBusinesses,
      labeledOutcomes,
      positiveOutcomes,
      minimumSamples,
      reasons,
    };
  }

  private async withSuppression(
    businessId: string,
    contacts: Array<{
      email: string | null;
      phone: string | null;
      verificationStatus: string;
    }>,
  ) {
    const business = await this.prisma.business.findUnique({
      where: { id: businessId },
      select: { domain: true },
    });
    const records = await this.prisma.suppressionRecord.findMany({
      where: {
        isActive: true,
        OR: [
          { type: 'BUSINESS', normalizedValue: businessId },
          ...(business?.domain
            ? [{ type: 'DOMAIN' as const, normalizedValue: business.domain }]
            : []),
        ],
      },
      select: { type: true, normalizedValue: true },
    });
    const active = await this.prisma.suppressionRecord.findMany({
      where: { isActive: true },
      select: { type: true, normalizedValue: true },
      take: 5000,
    });
    const suppressedValues = new Set(
      [...records, ...active].map((row) => `${row.type}:${row.normalizedValue}`),
    );
    const domain = business?.domain ?? null;
    const businessSuppressed =
      suppressedValues.has(`BUSINESS:${businessId}`) ||
      (domain ? suppressedValues.has(`DOMAIN:${domain}`) : false);

    return contacts.map((contact) => {
      const email = contact.email?.trim().toLowerCase() ?? null;
      const phone = contact.phone ? normalizeSuppressionValue('PHONE', contact.phone) : null;
      const domainOfEmail = email ? email.slice(email.indexOf('@') + 1) : null;
      const suppressed =
        businessSuppressed ||
        (email
          ? suppressedValues.has(`EMAIL:${email}`) ||
            suppressedValues.has(`DOMAIN:${domainOfEmail}`)
          : false) ||
        (phone ? suppressedValues.has(`PHONE:${phone}`) : false);
      return {
        hasEmail: Boolean(email),
        hasPhone: Boolean(phone),
        verified: contact.verificationStatus === 'VERIFIED',
        suppressed,
      };
    });
  }

  private sanitizeResult(result: ScoreResult): ScoreResult {
    const score = Math.max(0, Math.min(100, Math.round(Number(result.score) || 0)));
    const factors: ScoringFactor[] = Array.isArray(result.factors)
      ? result.factors.map((factor) => ({
          key: String(factor.key),
          label: String(factor.label),
          points: Math.max(0, Number(factor.points) || 0),
          maxPoints: Math.max(0, Number(factor.maxPoints) || 0),
          reason: String(factor.reason),
          ...(Array.isArray(factor.evidence)
            ? { evidence: factor.evidence.map(String) }
            : {}),
        }))
      : [];
    return {
      score,
      classification:
        score >= 70 ? 'high' : score >= 40 ? 'medium' : 'low',
      factors,
      explanation:
        typeof result.explanation === 'string' && result.explanation.trim()
          ? result.explanation
          : 'Puntuación calculada con el modelo explicativo configurado.',
      disclaimer:
        typeof result.disclaimer === 'string'
          ? result.disclaimer
          : 'Puntuación orientativa basada en evidencia disponible; no constituye una garantía comercial.',
      calculatedAt: new Date().toISOString(),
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
  }): LeadScoreDto {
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
    };
  }
}

export function normalizeLeadStatusLabel(value: string): string {
  return toApiLeadStatus(value);
}
