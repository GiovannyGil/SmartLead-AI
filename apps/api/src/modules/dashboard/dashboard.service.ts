import { Injectable } from '@nestjs/common';
import type {
  ActivityPoint,
  DashboardMetrics,
  DashboardOverview,
} from '@smartlead/shared-types';
import { PrismaService } from '../../database/prisma.service';

@Injectable()
export class DashboardService {
  constructor(private readonly prisma: PrismaService) {}

  async getOverview(): Promise<DashboardOverview> {
    const since = new Date();
    since.setUTCHours(0, 0, 0, 0);
    since.setUTCDate(since.getUTCDate() - 6);

    const [
      totalBusinesses,
      analyzedBusinesses,
      pendingProspects,
      highPotentialProspects,
      contactableProspects,
      generatedProposals,
      managedCommunications,
      recentBusinesses,
      recentAnalyses,
      recentProposals,
    ] = await Promise.all([
      this.prisma.business.count(),
      this.prisma.business.count({
        where: { analyses: { some: { status: 'COMPLETED' } } },
      }),
      this.prisma.business.count({
        where: {
          leadStatus: {
            in: ['NEW', 'PENDING_ANALYSIS', 'PENDING_CONTACT'],
          },
        },
      }),
      this.prisma.business.count({ where: { leadStatus: 'HIGH_POTENTIAL' } }),
      this.prisma.business.count({
        where: {
          contacts: { some: {} },
          leadStatus: { notIn: ['DISCARDED', 'NOT_INTERESTED'] },
        },
      }),
      this.prisma.proposal.count(),
      this.prisma.communication.count(),
      this.prisma.business.findMany({
        where: { createdAt: { gte: since } },
        select: { createdAt: true },
      }),
      this.prisma.businessAnalysis.findMany({
        where: { status: 'COMPLETED', completedAt: { gte: since } },
        select: { completedAt: true },
      }),
      this.prisma.proposal.findMany({
        where: { createdAt: { gte: since } },
        select: { createdAt: true },
      }),
    ]);

    const metrics: DashboardMetrics = {
      totalBusinesses,
      analyzedBusinesses,
      pendingProspects,
      highPotentialProspects,
      contactableProspects,
      generatedProposals,
      managedCommunications,
    };

    const buckets = new Map<string, ActivityPoint>();
    const dayLabel = new Intl.DateTimeFormat('es-CO', {
      weekday: 'short',
      day: 'numeric',
    });
    for (let offset = 6; offset >= 0; offset -= 1) {
      const date = new Date();
      date.setUTCHours(0, 0, 0, 0);
      date.setUTCDate(date.getUTCDate() - offset);
      const key = date.toISOString().slice(0, 10);
      buckets.set(key, {
        date: key,
        label: dayLabel.format(date).replace('.', ''),
        businesses: 0,
        analyses: 0,
        proposals: 0,
      });
    }
    for (const row of recentBusinesses) {
      const key = row.createdAt.toISOString().slice(0, 10);
      const bucket = buckets.get(key);
      if (bucket) bucket.businesses += 1;
    }
    for (const row of recentAnalyses) {
      if (!row.completedAt) continue;
      const key = row.completedAt.toISOString().slice(0, 10);
      const bucket = buckets.get(key);
      if (bucket) bucket.analyses += 1;
    }
    for (const row of recentProposals) {
      const key = row.createdAt.toISOString().slice(0, 10);
      const bucket = buckets.get(key);
      if (bucket) bucket.proposals += 1;
    }

    return {
      metrics,
      activity: Array.from(buckets.values()),
      isPreview: false,
    };
  }
}
