import { Injectable } from '@nestjs/common';
import { DEFAULT_HIGH_POTENTIAL_THRESHOLD } from '@smartlead/shared-constants';
import type { ScoringWeights } from '@smartlead/shared-types';
import { PrismaService } from '../../database/prisma.service';
import type { Prisma } from '../../generated/prisma/client';

const SETTING_KEYS = {
  scoring: 'scoring.weights',
  providers: 'providers.enabled',
} as const;

export const DEFAULT_SCORING_WEIGHTS: ScoringWeights = {
  opportunities: 25,
  informationQuality: 15,
  digitalPresence: 20,
  contactability: 15,
  serviceCompatibility: 15,
  needEvidence: 10,
  highPotentialThreshold: DEFAULT_HIGH_POTENTIAL_THRESHOLD,
};

export const DEFAULT_PROVIDER_FLAGS: Record<string, boolean> = {
  manual: true,
  openstreetmap: true,
  'official-data': true,
  'web-directory': false,
  'search-engine': false,
  'social-media': false,
};

/** Acceso a configuracion persistida en AppSetting con valores por defecto. */
@Injectable()
export class AppSettingsService {
  constructor(private readonly prisma: PrismaService) {}

  async getScoringWeights(): Promise<ScoringWeights> {
    try {
      const row = await this.prisma.appSetting.findUnique({
        where: { key: SETTING_KEYS.scoring },
      });
      if (!row || typeof row.value !== 'object' || row.value === null) {
        return { ...DEFAULT_SCORING_WEIGHTS };
      }
      const value = row.value as Partial<ScoringWeights>;
      return this.sanitizeWeights({ ...DEFAULT_SCORING_WEIGHTS, ...value });
    } catch {
      return { ...DEFAULT_SCORING_WEIGHTS };
    }
  }

  async updateScoringWeights(input: Partial<ScoringWeights>): Promise<ScoringWeights> {
    const current = await this.getScoringWeights();
    const next = this.sanitizeWeights({ ...current, ...input });
    await this.prisma.appSetting.upsert({
      where: { key: SETTING_KEYS.scoring },
      create: {
        key: SETTING_KEYS.scoring,
        value: next as unknown as Prisma.InputJsonValue,
      },
      update: { value: next as unknown as Prisma.InputJsonValue },
    });
    return next;
  }

  async getProviderFlags(): Promise<Record<string, boolean>> {
    try {
      const row = await this.prisma.appSetting.findUnique({
        where: { key: SETTING_KEYS.providers },
      });
      if (!row || typeof row.value !== 'object' || row.value === null) {
        return { ...DEFAULT_PROVIDER_FLAGS };
      }
      return {
        ...DEFAULT_PROVIDER_FLAGS,
        ...(row.value as Record<string, boolean>),
      };
    } catch {
      return { ...DEFAULT_PROVIDER_FLAGS };
    }
  }

  async updateProviderFlags(
    input: Record<string, boolean>,
  ): Promise<Record<string, boolean>> {
    const current = await this.getProviderFlags();
    const next: Record<string, boolean> = { ...current };
    for (const [key, value] of Object.entries(input)) {
      if (typeof value === 'boolean' && key in DEFAULT_PROVIDER_FLAGS) {
        next[key] = value;
      }
    }
    await this.prisma.appSetting.upsert({
      where: { key: SETTING_KEYS.providers },
      create: { key: SETTING_KEYS.providers, value: next },
      update: { value: next },
    });
    return next;
  }

  private sanitizeWeights(weights: ScoringWeights): ScoringWeights {
    const clamp = (value: number, min: number, max: number) =>
      Math.min(max, Math.max(min, Math.round(value)));
    return {
      opportunities: clamp(weights.opportunities, 0, 60),
      informationQuality: clamp(weights.informationQuality, 0, 40),
      digitalPresence: clamp(weights.digitalPresence, 0, 40),
      contactability: clamp(weights.contactability, 0, 40),
      serviceCompatibility: clamp(weights.serviceCompatibility, 0, 40),
      needEvidence: clamp(weights.needEvidence, 0, 40),
      highPotentialThreshold: clamp(weights.highPotentialThreshold, 50, 95),
    };
  }
}
