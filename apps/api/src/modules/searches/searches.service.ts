import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import type {
  ConnectorInfo,
  ScrapingJobDto,
  SearchDto,
  SearchExecutionDto,
  SearchFilterInput,
  SourceType,
} from '@smartlead/shared-types';
import type { Prisma } from '../../generated/prisma/client';
import { PrismaService } from '../../database/prisma.service';
import { AuditService } from '../../common/services/audit.service';
import { AppSettingsService } from '../../common/services/app-settings.service';
import {
  connectorIdsForFilters,
  DiscoveryProcessor,
} from './discovery.processor';
import { DiscoveryQueueService } from './discovery-queue.service';
import type {
  CreateSearchDto,
  SearchFilterDto,
  UpdateSearchDto,
} from './dto/search.dto';

const ACTIVE_EXECUTION_STATUSES = ['PENDING', 'QUEUED', 'RUNNING'] as const;

function toJson(value: unknown): Prisma.InputJsonValue {
  return JSON.parse(JSON.stringify(value)) as Prisma.InputJsonValue;
}

@Injectable()
export class SearchesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly processor: DiscoveryProcessor,
    private readonly queue: DiscoveryQueueService,
    private readonly settings: AppSettingsService,
  ) {}

  async list(q?: string, savedOnly?: boolean): Promise<SearchDto[]> {
    const searches = await this.prisma.search.findMany({
      where: {
        ...(q
          ? { name: { contains: q, mode: 'insensitive' } }
          : {}),
        ...(savedOnly ? { isSaved: true } : {}),
      },
      include: {
        filters: true,
        executions: {
          orderBy: { createdAt: 'desc' },
          take: 1,
          include: { jobs: { orderBy: { createdAt: 'asc' } } },
        },
        _count: { select: { executions: true } },
      },
      orderBy: { updatedAt: 'desc' },
      take: 200,
    });
    return searches.map((search) => ({
      id: search.id,
      name: search.name,
      description: search.description,
      isSaved: search.isSaved,
      filters: this.filtersFromRows(search.filters),
      createdAt: search.createdAt.toISOString(),
      updatedAt: search.updatedAt.toISOString(),
      latestExecution: search.executions[0]
        ? this.toExecutionDto(search.executions[0])
        : null,
      executionsCount: search._count.executions,
    }));
  }

  async getById(id: string): Promise<SearchDto> {
    const search = await this.prisma.search.findUnique({
      where: { id },
      include: {
        filters: true,
        executions: {
          orderBy: { createdAt: 'desc' },
          take: 1,
          include: { jobs: { orderBy: { createdAt: 'asc' } } },
        },
        _count: { select: { executions: true } },
      },
    });
    if (!search) {
      throw new NotFoundException('Búsqueda no encontrada');
    }
    return {
      id: search.id,
      name: search.name,
      description: search.description,
      isSaved: search.isSaved,
      filters: this.filtersFromRows(search.filters),
      createdAt: search.createdAt.toISOString(),
      updatedAt: search.updatedAt.toISOString(),
      latestExecution: search.executions[0]
        ? this.toExecutionDto(search.executions[0])
        : null,
      executionsCount: search._count.executions,
    };
  }

  async create(actorId: string, dto: CreateSearchDto): Promise<SearchDto> {
    const filterRows = this.filtersToRows(dto.filters);
    const search = await this.prisma.search.create({
      data: {
        name: dto.name.trim(),
        description: dto.description?.trim() || null,
        isSaved: dto.isSaved ?? false,
        createdById: actorId,
        filters: { create: filterRows },
      },
    });
    await this.audit.log(actorId, 'search.created', 'Search', search.id, {
      name: search.name,
    });
    return this.getById(search.id);
  }

  async update(
    actorId: string,
    id: string,
    dto: UpdateSearchDto,
  ): Promise<SearchDto> {
    const existing = await this.prisma.search.findUnique({ where: { id } });
    if (!existing) {
      throw new NotFoundException('Búsqueda no encontrada');
    }
    await this.prisma.$transaction(async (tx) => {
      await tx.search.update({
        where: { id },
        data: {
          ...(dto.name !== undefined ? { name: dto.name.trim() } : {}),
          ...(dto.description !== undefined
            ? { description: dto.description?.trim() || null }
            : {}),
          ...(dto.isSaved !== undefined ? { isSaved: dto.isSaved } : {}),
        },
      });
      if (dto.filters !== undefined) {
        await tx.searchFilter.deleteMany({ where: { searchId: id } });
        await tx.searchFilter.createMany({
          data: this.filtersToRows(dto.filters).map((row) => ({
            ...row,
            searchId: id,
          })),
        });
      }
    });
    await this.audit.log(actorId, 'search.updated', 'Search', id, {
      fields: Object.keys(dto),
    });
    return this.getById(id);
  }

  async remove(actorId: string, id: string): Promise<{ ok: true }> {
    const existing = await this.prisma.search.findUnique({ where: { id } });
    if (!existing) {
      throw new NotFoundException('Búsqueda no encontrada');
    }
    await this.prisma.search.delete({ where: { id } });
    await this.audit.log(actorId, 'search.deleted', 'Search', id, {
      name: existing.name,
    });
    return { ok: true };
  }

  async execute(actorId: string, id: string): Promise<SearchExecutionDto> {
    const search = await this.prisma.search.findUnique({
      where: { id },
      include: { filters: true },
    });
    if (!search) {
      throw new NotFoundException('Búsqueda no encontrada');
    }
    const active = await this.prisma.searchExecution.findFirst({
      where: { searchId: id, status: { in: [...ACTIVE_EXECUTION_STATUSES] } },
    });
    if (active) {
      throw new ConflictException(
        'Esta búsqueda ya tiene una ejecución en curso. Espera a que termine o cancélala.',
      );
    }
    const filters = this.filtersFromRows(search.filters);
    const connectorIds = connectorIdsForFilters(filters);
    if (connectorIds.length === 0) {
      throw new BadRequestException(
        'Selecciona al menos una fuente o conector para ejecutar la búsqueda',
      );
    }
    const availability = new Map(
      this.processor
        .getAllConnectors()
        .map((connector) => [
          connector.info.id,
          connector.isAvailable(this.processor.buildContext(filters)),
        ]),
    );
    const execution = await this.prisma.searchExecution.create({
      data: {
        searchId: id,
        status: 'PENDING',
        jobs: {
          create: connectorIds.map((connectorId) => {
            const connector = this.processor
              .getAllConnectors()
              .find((item) => item.info.id === connectorId);
            const available = availability.get(connectorId);
            const reason = available?.available
              ? null
              : available?.reason ?? connector?.info.reason ?? null;
            return {
              sourceType: (connector?.info.sourceType ?? 'OTHER') as SourceType,
              connector: connectorId,
              query: toJson({ filters }),
              status: reason ? 'FAILED' : 'QUEUED',
              error: reason ? `Conector no disponible: ${reason}` : null,
              finishedAt: reason ? new Date() : null,
            };
          }),
        },
      },
      include: { jobs: { orderBy: { createdAt: 'asc' } } },
    });
    await this.prisma.searchExecution.update({
      where: { id: execution.id },
      data: { status: 'QUEUED', startedAt: new Date() },
    });
    await this.audit.log(actorId, 'search.executed', 'Search', id, {
      executionId: execution.id,
      connectors: connectorIds,
    });
    await this.queue.enqueue(execution.id);
    return this.getExecution(execution.id);
  }

  async listExecutions(searchId: string): Promise<SearchExecutionDto[]> {
    const search = await this.prisma.search.findUnique({
      where: { id: searchId },
      select: { id: true },
    });
    if (!search) {
      throw new NotFoundException('Búsqueda no encontrada');
    }
    const executions = await this.prisma.searchExecution.findMany({
      where: { searchId },
      orderBy: { createdAt: 'desc' },
      take: 30,
      include: { jobs: { orderBy: { createdAt: 'asc' } } },
    });
    return executions.map((execution) => this.toExecutionDto(execution));
  }

  async getExecution(id: string): Promise<SearchExecutionDto> {
    const execution = await this.prisma.searchExecution.findUnique({
      where: { id },
      include: {
        jobs: { orderBy: { createdAt: 'asc' } },
        search: { select: { id: true, name: true } },
      },
    });
    if (!execution) {
      throw new NotFoundException('Ejecución no encontrada');
    }
    const dto = this.toExecutionDto(execution);
    dto.search = execution.search;
    return dto;
  }

  async cancelExecution(
    actorId: string,
    id: string,
  ): Promise<SearchExecutionDto> {
    const execution = await this.prisma.searchExecution.findUnique({
      where: { id },
    });
    if (!execution) {
      throw new NotFoundException('Ejecución no encontrada');
    }
    if (!ACTIVE_EXECUTION_STATUSES.includes(execution.status as never)) {
      throw new ConflictException('La ejecución ya finalizó');
    }
    await this.prisma.$transaction([
      this.prisma.searchExecution.update({
        where: { id },
        data: {
          status: 'CANCELLED',
          finishedAt: new Date(),
          error: 'Cancelada por el usuario',
        },
      }),
      this.prisma.scrapingJob.updateMany({
        where: {
          executionId: id,
          status: { in: ['PENDING', 'QUEUED', 'RUNNING'] },
        },
        data: {
          status: 'CANCELLED',
          finishedAt: new Date(),
          error: 'Cancelada por el usuario',
        },
      }),
    ]);
    await this.audit.log(actorId, 'search.execution_cancelled', 'SearchExecution', id);
    return this.getExecution(id);
  }

  async connectors(): Promise<ConnectorInfo[]> {
    const flags = await this.settings.getProviderFlags();
    const context = this.processor.buildContext({});
    return this.processor.getAllConnectors().map((connector) => {
      const availability = connector.isAvailable(context);
      const enabled = flags[connector.info.id] !== false;
      if (!enabled) {
        return {
          ...connector.info,
          available: false,
          reason:
            connector.info.reason ??
            'Conector deshabilitado en la configuración de proveedores',
        };
      }
      return {
        ...connector.info,
        available: availability.available,
        reason: availability.reason ?? connector.info.reason ?? null,
      };
    });
  }

  private filtersFromRows(
    rows: Array<{ field: string; value: Prisma.JsonValue }>,
  ): SearchFilterInput {
    const filters: Record<string, unknown> = {};
    for (const row of rows) {
      filters[row.field] = row.value;
    }
    return filters as SearchFilterInput;
  }

  private filtersToRows(
    filters: SearchFilterDto,
  ): Array<{ field: string; operator: string; value: Prisma.InputJsonValue }> {
    const rows: Array<{
      field: string;
      operator: string;
      value: Prisma.InputJsonValue;
    }> = [];
    for (const [field, value] of Object.entries(filters)) {
      if (value === undefined || value === null) continue;
      if (typeof value === 'string' && value.trim() === '') continue;
      if (Array.isArray(value) && value.length === 0) continue;
      rows.push({
        field,
        operator: Array.isArray(value) ? 'in' : 'eq',
        value: JSON.parse(JSON.stringify(value)) as Prisma.InputJsonValue,
      });
    }
    return rows;
  }

  private toExecutionDto(execution: {
    id: string;
    searchId: string;
    status: string;
    progress: number;
    foundCount: number;
    error: string | null;
    stats: Prisma.JsonValue | null;
    startedAt: Date | null;
    finishedAt: Date | null;
    createdAt: Date;
    updatedAt: Date;
    jobs: Array<{
      id: string;
      executionId: string;
      sourceType: string;
      connector: string;
      query: Prisma.JsonValue | null;
      status: string;
      progress: number;
      attempts: number;
      maxAttempts: number;
      error: string | null;
      result: Prisma.JsonValue | null;
      startedAt: Date | null;
      finishedAt: Date | null;
      createdAt: Date;
      updatedAt: Date;
    }>;
  }): SearchExecutionDto {
    return {
      id: execution.id,
      searchId: execution.searchId,
      status: execution.status as SearchExecutionDto['status'],
      progress: execution.progress,
      foundCount: execution.foundCount,
      error: execution.error,
      stats: execution.stats as SearchExecutionDto['stats'],
      startedAt: execution.startedAt?.toISOString() ?? null,
      finishedAt: execution.finishedAt?.toISOString() ?? null,
      createdAt: execution.createdAt.toISOString(),
      updatedAt: execution.updatedAt.toISOString(),
      jobs: execution.jobs.map(
        (job) =>
          ({
            id: job.id,
            executionId: job.executionId,
            sourceType: job.sourceType as ScrapingJobDto['sourceType'],
            connector: job.connector,
            query: job.query as ScrapingJobDto['query'],
            status: job.status as ScrapingJobDto['status'],
            progress: job.progress,
            attempts: job.attempts,
            maxAttempts: job.maxAttempts,
            error: job.error,
            result: job.result as ScrapingJobDto['result'],
            startedAt: job.startedAt?.toISOString() ?? null,
            finishedAt: job.finishedAt?.toISOString() ?? null,
            createdAt: job.createdAt.toISOString(),
            updatedAt: job.updatedAt.toISOString(),
          }) satisfies ScrapingJobDto,
      ),
    };
  }
}
