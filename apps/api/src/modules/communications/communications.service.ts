import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import type {
  CommunicationDto,
  PaginatedResponse,
} from '@smartlead/shared-types';
import type { Prisma } from '../../generated/prisma/client';
import { PrismaService } from '../../database/prisma.service';
import { AuditService } from '../../common/services/audit.service';
import { SuppressionService } from '../suppressions/suppressions.service';
import { normalizePagination, paginated } from '../../common/utils/pagination';
import type {
  CommunicationInputDto,
  CommunicationListQueryDto,
  UpdateCommunicationDto,
} from './dto/communication.dto';

const COMMUNICATION_INCLUDE = {
  business: { select: { id: true, name: true } },
  contact: { select: { id: true, name: true, email: true, phone: true } },
  proposal: { select: { id: true, title: true } },
  history: { orderBy: { occurredAt: 'desc' as const } },
} satisfies Prisma.CommunicationInclude;

type CommunicationRow = Prisma.CommunicationGetPayload<{
  include: typeof COMMUNICATION_INCLUDE;
}>;

@Injectable()
export class CommunicationsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly suppressions: SuppressionService,
  ) {}

  async list(
    query: CommunicationListQueryDto,
  ): Promise<PaginatedResponse<CommunicationDto>> {
    const { page, pageSize, skip, take } = normalizePagination(
      query.page,
      query.pageSize,
    );
    const where: Prisma.CommunicationWhereInput = {};
    if (query.businessId) where.businessId = query.businessId;
    if (query.contactId) where.contactId = query.contactId;
    if (query.channel) where.channel = query.channel;
    if (query.direction) where.direction = query.direction;
    if (query.q?.trim()) {
      const q = query.q.trim();
      where.OR = [
        { subject: { contains: q, mode: 'insensitive' } },
        { content: { contains: q, mode: 'insensitive' } },
        { outcome: { contains: q, mode: 'insensitive' } },
        { business: { name: { contains: q, mode: 'insensitive' } } },
      ];
    }
    const [rows, total] = await Promise.all([
      this.prisma.communication.findMany({
        where,
        include: COMMUNICATION_INCLUDE,
        orderBy: { occurredAt: 'desc' },
        skip,
        take,
      }),
      this.prisma.communication.count({ where }),
    ]);
    return paginated(
      rows.map((row) => this.map(row)),
      total,
      page,
      pageSize,
    );
  }

  async getById(id: string): Promise<CommunicationDto> {
    const row = await this.prisma.communication.findUnique({
      where: { id },
      include: COMMUNICATION_INCLUDE,
    });
    if (!row) {
      throw new NotFoundException('Comunicación no encontrada');
    }
    return this.map(row);
  }

  async create(
    actorId: string,
    dto: CommunicationInputDto,
  ): Promise<CommunicationDto> {
    const business = await this.prisma.business.findUnique({
      where: { id: dto.businessId },
      select: { id: true, domain: true, leadStatus: true },
    });
    if (!business) {
      throw new NotFoundException('Negocio no encontrado');
    }
    let contact: {
      id: string;
      businessId: string;
      email: string | null;
      phone: string | null;
    } | null = null;
    if (dto.contactId) {
      contact = await this.prisma.contact.findUnique({
        where: { id: dto.contactId },
        select: { id: true, businessId: true, email: true, phone: true },
      });
      if (!contact || contact.businessId !== dto.businessId) {
        throw new BadRequestException(
          'El contacto seleccionado no pertenece al negocio indicado',
        );
      }
    }
    if (dto.proposalId) {
      const proposal = await this.prisma.proposal.findUnique({
        where: { id: dto.proposalId },
        select: { businessId: true },
      });
      if (!proposal || proposal.businessId !== dto.businessId) {
        throw new BadRequestException(
          'La propuesta seleccionada no pertenece al negocio indicado',
        );
      }
    }
    const direction = dto.direction ?? 'OUTBOUND';
    if (direction === 'OUTBOUND') {
      const suppression = await this.suppressions.check({
        businessId: dto.businessId,
        contactId: contact?.id ?? null,
        email: contact?.email ?? null,
        phone: contact?.phone ?? null,
        domain: business.domain,
      });
      if (suppression) {
        throw new BadRequestException(
          `No se puede registrar una comunicación saliente: el contacto o negocio está excluido (${suppression.type}).`,
        );
      }
    }
    const occurredAt = dto.occurredAt ? new Date(dto.occurredAt) : new Date();
    if (Number.isNaN(occurredAt.getTime())) {
      throw new BadRequestException('La fecha de la comunicación no es válida');
    }
    const created = await this.prisma.$transaction(async (tx) => {
      const communication = await tx.communication.create({
        data: {
          businessId: dto.businessId,
          contactId: dto.contactId || null,
          proposalId: dto.proposalId || null,
          channel: dto.channel,
          direction,
          subject: dto.subject?.trim() || null,
          content: dto.content?.trim() || null,
          outcome: dto.outcome?.trim() || null,
          notes: dto.notes?.trim() || null,
          occurredAt,
          history: {
            create: {
              event: 'CREATED',
              detail:
                direction === 'OUTBOUND'
                  ? 'Comunicación saliente registrada'
                  : 'Comunicación entrante registrada',
              occurredAt,
            },
          },
        },
        include: COMMUNICATION_INCLUDE,
      });
      await this.syncLeadStatus(tx, dto.businessId, direction, business.leadStatus);
      return communication;
    });
    await this.audit.log(
      actorId,
      'communication.created',
      'Communication',
      created.id,
      {
        businessId: dto.businessId,
        channel: dto.channel,
        direction,
      },
    );
    return this.map(created);
  }

  async update(
    actorId: string,
    id: string,
    dto: UpdateCommunicationDto,
  ): Promise<CommunicationDto> {
    const existing = await this.prisma.communication.findUnique({ where: { id } });
    if (!existing) {
      throw new NotFoundException('Comunicación no encontrada');
    }
    const updated = await this.prisma.communication.update({
      where: { id },
      data: {
        ...(dto.channel !== undefined ? { channel: dto.channel } : {}),
        ...(dto.direction !== undefined ? { direction: dto.direction } : {}),
        ...(dto.subject !== undefined
          ? { subject: dto.subject?.trim() || null }
          : {}),
        ...(dto.content !== undefined
          ? { content: dto.content?.trim() || null }
          : {}),
        ...(dto.outcome !== undefined
          ? { outcome: dto.outcome?.trim() || null }
          : {}),
        ...(dto.notes !== undefined ? { notes: dto.notes?.trim() || null } : {}),
        ...(dto.occurredAt !== undefined
          ? { occurredAt: new Date(dto.occurredAt) }
          : {}),
        history: {
          create: {
            event: 'UPDATED',
            detail:
              dto.outcome !== undefined
                ? `Resultado actualizado: ${dto.outcome?.trim() || 'sin resultado'}`
                : 'Comunicación actualizada',
          },
        },
      },
      include: COMMUNICATION_INCLUDE,
    });
    await this.audit.log(actorId, 'communication.updated', 'Communication', id, {
      fields: Object.keys(dto),
    });
    return this.map(updated);
  }

  async remove(actorId: string, id: string): Promise<{ ok: true }> {
    const existing = await this.prisma.communication.findUnique({ where: { id } });
    if (!existing) {
      throw new NotFoundException('Comunicación no encontrada');
    }
    await this.prisma.communication.delete({ where: { id } });
    await this.audit.log(actorId, 'communication.deleted', 'Communication', id, {
      businessId: existing.businessId,
    });
    return { ok: true };
  }

  private async syncLeadStatus(
    tx: Prisma.TransactionClient,
    businessId: string,
    direction: 'OUTBOUND' | 'INBOUND',
    currentStatus: string,
  ): Promise<void> {
    if (direction === 'OUTBOUND') {
      if (
        ['NEW', 'PENDING_ANALYSIS', 'ANALYZED', 'HIGH_POTENTIAL', 'PENDING_CONTACT'].includes(
          currentStatus,
        )
      ) {
        await tx.business.update({
          where: { id: businessId },
          data: { leadStatus: 'CONTACTED' },
        });
      }
    } else if (direction === 'INBOUND') {
      if (['NEW', 'ANALYZED', 'HIGH_POTENTIAL', 'PENDING_CONTACT', 'CONTACTED'].includes(currentStatus)) {
        await tx.business.update({
          where: { id: businessId },
          data: { leadStatus: 'RESPONDED' },
        });
      }
    }
  }

  private map(row: CommunicationRow): CommunicationDto {
    return {
      id: row.id,
      businessId: row.businessId,
      ...(row.business ? { business: row.business } : {}),
      contactId: row.contactId,
      contact: row.contact ?? null,
      proposalId: row.proposalId,
      proposal: row.proposal ?? null,
      channel: row.channel,
      direction: row.direction,
      subject: row.subject,
      content: row.content,
      outcome: row.outcome,
      notes: row.notes,
      occurredAt: row.occurredAt.toISOString(),
      createdAt: row.createdAt.toISOString(),
      updatedAt: row.updatedAt.toISOString(),
      history: row.history.map((entry) => ({
        id: entry.id,
        event: entry.event,
        detail: entry.detail,
        occurredAt: entry.occurredAt.toISOString(),
      })),
    };
  }
}
