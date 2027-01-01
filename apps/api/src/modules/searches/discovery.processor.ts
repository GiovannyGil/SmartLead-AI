import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { DiscoveredBusiness, SearchFilterInput } from '@smartlead/shared-types';
import type { Prisma } from '../../generated/prisma/client';
import { PrismaService } from '../../database/prisma.service';
import { AppSettingsService } from '../../common/services/app-settings.service';
import { IngestionService } from './ingestion.service';
import { ManualConnector } from './connectors/manual.connector';
import { OfficialDataConnector } from './connectors/official-data.connector';
import { OpenStreetMapConnector } from './connectors/openstreetmap.connector';
import {
  SearchEngineConnector,
  SocialMediaConnector,
  WebDirectoryConnector,
} from './connectors/unavailable.connectors';
import type { ConnectorContext, DiscoveryConnector } from './connectors/connector.interface';

const DEFAULT_CONNECTOR_IDS = ['manual', 'openstreetmap', 'official-data'];
const SOURCE_ALIASES: Record<string, string[]> = {
  MANUAL: ['manual'],
  OFFICIAL_API: ['openstreetmap', 'official-data'],
  DIRECTORIES: ['web-directory'],
  SEARCH_ENGINE: ['search-engine'],
  SOCIAL_MEDIA: ['social-media'],
  OTHER: [],
  WEBSITE: [],
};

export function connectorIdsForFilters(filters: SearchFilterInput): string[] {
  const selected = (filters.sources ?? [])
    .map((source) => source.trim())
    .filter(Boolean);
  if (selected.length === 0) {
    const defaults = [...DEFAULT_CONNECTOR_IDS];
    if (!filters.manualEntries?.trim()) {
      return defaults.filter((id) => id !== 'manual');
    }
    return defaults;
  }
  const resolved = new Set<string>();
  for (const value of selected) {
    const upper = value.toUpperCase();
    if (SOURCE_ALIASES[upper]) {
      for (const alias of SOURCE_ALIASES[upper] ?? []) resolved.add(alias);
    } else if (value === 'osm' || value === 'openstreetmap') {
      resolved.add('openstreetmap');
    } else if (value === 'official-data' || value === 'official') {
      resolved.add('official-data');
    } else if (value === 'manual') {
      resolved.add('manual');
    } else if (value === 'web-directory' || value === 'directories') {
      resolved.add('web-directory');
    } else if (value === 'search-engine' || value === 'searchengine') {
      resolved.add('search-engine');
    } else if (value === 'social-media' || value === 'socialmedia') {
      resolved.add('social-media');
    }
  }
  return Array.from(resolved);
}

@Injectable()
export class DiscoveryProcessor {
  private readonly logger = new Logger(DiscoveryProcessor.name);
  private readonly connectors: DiscoveryConnector[];

  constructor(
    private readonly prisma: PrismaService,
    private readonly ingestion: IngestionService,
    private readonly settings: AppSettingsService,
    private readonly config: ConfigService,
    manual: ManualConnector,
    osm: OpenStreetMapConnector,
    official: OfficialDataConnector,
    webDirectory: WebDirectoryConnector,
    searchEngine: SearchEngineConnector,
    socialMedia: SocialMediaConnector,
  ) {
    this.connectors = [
      manual,
      osm,
      official,
      webDirectory,
      searchEngine,
      socialMedia,
    ];
  }

  getAllConnectors(): DiscoveryConnector[] {
    return this.connectors;
  }

  buildContext(filters: SearchFilterInput): ConnectorContext {
    return {
      filters,
      limit: Math.min(Math.max(filters.limit ?? 25, 1), 200),
      config: {
        enabled: this.config.get<boolean>('ENABLE_OSM_CONNECTOR', true),
        officialDataUrl:
          this.config.get<string>('OFFICIAL_DATA_URL')?.trim() || null,
        officialDataAttribution:
          this.config.get<string>('OFFICIAL_DATA_ATTRIBUTION')?.trim() || null,
        osmNominatimUrl:
          this.config.get<string>('OSM_NOMINATIM_URL') ??
          'https://nominatim.openstreetmap.org',
        osmOverpassUrl:
          this.config.get<string>('OSM_OVERPASS_URL') ??
          'https://overpass-api.de/api/interpreter',
      },
    };
  }

  /**
   * Procesa una ejecucion completa. Es idempotente: si se reintenta, solo
   * ejecuta los jobs que aun no estan en estado terminal.
   */
  async processExecution(executionId: string): Promise<void> {
    const execution = await this.prisma.searchExecution.findUnique({
      where: { id: executionId },
      include: { jobs: { orderBy: { createdAt: 'asc' } }, search: true },
    });
    if (!execution) {
      this.logger.warn(`Ejecución ${executionId} no encontrada`);
      return;
    }
    if (execution.status === 'CANCELLED' || execution.status === 'COMPLETED') {
      return;
    }
    await this.prisma.searchExecution.update({
      where: { id: executionId },
      data: {
        status: 'RUNNING',
        startedAt: execution.startedAt ?? new Date(),
        error: null,
      },
    });

    const totalJobs = execution.jobs.length;
    const results: Array<Record<string, unknown>> = [];
    let processed = 0;

    for (const job of execution.jobs) {
      const current = await this.prisma.searchExecution.findUnique({
        where: { id: executionId },
        select: { status: true },
      });
      if (current?.status === 'CANCELLED') {
        break;
      }
      if (job.status === 'COMPLETED' || job.status === 'FAILED') {
        processed += 1;
        results.push(
          (job.result as Record<string, unknown> | null) ?? {
            connector: job.connector,
            status: job.status,
            error: job.error,
          },
        );
        continue;
      }
      const jobResult = await this.processJob(job.id);
      results.push(jobResult);
      processed += 1;
      const progress = totalJobs === 0 ? 100 : Math.round((processed / totalJobs) * 100);
      await this.prisma.searchExecution.update({
        where: { id: executionId },
        data: { progress },
      });
    }

    const finalExecution = await this.prisma.searchExecution.findUnique({
      where: { id: executionId },
      include: { jobs: true },
    });
    if (!finalExecution || finalExecution.status === 'CANCELLED') {
      return;
    }
    const foundCount = finalExecution.jobs.reduce((sum, job) => {
      const result = job.result as { found?: number } | null;
      return sum + (typeof result?.found === 'number' ? result.found : 0);
    }, 0);
    const created = finalExecution.jobs.reduce((sum, job) => {
      const result = job.result as { created?: number } | null;
      return sum + (typeof result?.created === 'number' ? result.created : 0);
    }, 0);
    const merged = finalExecution.jobs.reduce((sum, job) => {
      const result = job.result as { merged?: number } | null;
      return sum + (typeof result?.merged === 'number' ? result.merged : 0);
    }, 0);
    const skipped = finalExecution.jobs.reduce((sum, job) => {
      const result = job.result as { skipped?: number } | null;
      return sum + (typeof result?.skipped === 'number' ? result.skipped : 0);
    }, 0);
    const allFailed =
      finalExecution.jobs.length > 0 &&
      finalExecution.jobs.every((job) => job.status === 'FAILED');
    const firstError =
      finalExecution.jobs.find((job) => job.error)?.error ?? null;

    await this.prisma.searchExecution.update({
      where: { id: executionId },
      data: {
        status: allFailed ? 'FAILED' : 'COMPLETED',
        progress: 100,
        foundCount,
        finishedAt: new Date(),
        error: allFailed ? firstError : null,
        stats: {
          found: foundCount,
          created,
          merged,
          skipped,
          connectors: results,
        } as unknown as Prisma.InputJsonValue,
      },
    });
  }

  private async processJob(jobId: string): Promise<Record<string, unknown>> {
    const job = await this.prisma.scrapingJob.findUnique({
      where: { id: jobId },
      include: { execution: { include: { search: { include: { filters: true } } } } },
    });
    if (!job) {
      return { error: 'Job no encontrado' };
    }
    const connector = this.connectors.find(
      (item) => item.info.id === job.connector,
    );
    const startedAt = new Date();
    await this.prisma.scrapingJob.update({
      where: { id: jobId },
      data: {
        status: 'RUNNING',
        progress: 5,
        attempts: { increment: 1 },
        startedAt,
        error: null,
      },
    });

    if (!connector) {
      const error = `Conector "${job.connector}" no reconocido`;
      await this.markJobFailed(jobId, error);
      return { connector: job.connector, status: 'FAILED', error };
    }

    const filters = this.reconstructFilters(job.execution.search.filters);
    const context = this.buildContext(filters);
    const availability = connector.isAvailable(context);
    if (!availability.available) {
      const error = `Conector no disponible: ${
        availability.reason ?? connector.info.reason ?? 'sin configuración'
      }`;
      await this.markJobFailed(jobId, error);
      return { connector: job.connector, status: 'FAILED', error };
    }

    const providerFlags = await this.settings.getProviderFlags();
    if (providerFlags[connector.info.id] === false) {
      const error = 'Conector deshabilitado en la configuración de proveedores';
      await this.markJobFailed(jobId, error);
      return { connector: job.connector, status: 'FAILED', error };
    }

    try {
      const discovered: DiscoveredBusiness[] = await connector.search(context);
      await this.prisma.scrapingJob.update({
        where: { id: jobId },
        data: { progress: 40 },
      });
      const outcome = await this.ingestion.ingest(discovered);
      const result = {
        connector: job.connector,
        found: discovered.length,
        created: outcome.created,
        merged: outcome.merged,
        skipped: outcome.skipped,
        errors: outcome.errors.slice(0, 10),
      };
      await this.prisma.scrapingJob.update({
        where: { id: jobId },
        data: {
          status: 'COMPLETED',
          progress: 100,
          finishedAt: new Date(),
          result: result as unknown as Prisma.InputJsonValue,
        },
      });
      return { ...result, status: 'COMPLETED' };
    } catch (error) {
      const message =
        error instanceof Error ? error.message : 'Error inesperado en el conector';
      await this.markJobFailed(jobId, message);
      return { connector: job.connector, status: 'FAILED', error: message };
    }
  }

  private async markJobFailed(jobId: string, error: string): Promise<void> {
    await this.prisma.scrapingJob.update({
      where: { id: jobId },
      data: {
        status: 'FAILED',
        progress: 100,
        error: error.slice(0, 1000),
        finishedAt: new Date(),
      },
    });
  }

  reconstructFilters(
    rows: Array<{ field: string; value: Prisma.JsonValue }>,
  ): SearchFilterInput {
    const filters: Record<string, unknown> = {};
    for (const row of rows) {
      filters[row.field] = row.value;
    }
    return filters as SearchFilterInput;
  }
}
