import {
  BadRequestException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { SERVICE_CATALOG } from '@smartlead/shared-constants';
import type {
  PaginatedResponse,
  ProposalSummary,
} from '@smartlead/shared-types';
import type { Prisma } from '../../generated/prisma/client';
import { PrismaService } from '../../database/prisma.service';
import { AuditService } from '../../common/services/audit.service';
import { normalizePagination, paginated } from '../../common/utils/pagination';
import { AiService } from '../ai/ai.service';
import type {
  CreateProposalDto,
  GenerateProposalDto,
  ProposalListQueryDto,
  UpdateProposalDto,
} from './dto/proposal.dto';

const PROPOSAL_INCLUDE = {
  business: { select: { id: true, name: true } },
  contact: { select: { id: true, name: true, email: true, phone: true } },
} satisfies Prisma.ProposalInclude;

type ProposalRow = Prisma.ProposalGetPayload<{
  include: typeof PROPOSAL_INCLUDE;
}>;

@Injectable()
export class ProposalsService {
  private readonly logger = new Logger(ProposalsService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly ai: AiService,
  ) {}

  async list(
    query: ProposalListQueryDto,
  ): Promise<PaginatedResponse<ProposalSummary>> {
    const { page, pageSize, skip, take } = normalizePagination(
      query.page,
      query.pageSize,
    );
    const where: Prisma.ProposalWhereInput = {};
    if (query.businessId) where.businessId = query.businessId;
    if (query.status) where.status = query.status;
    if (query.q?.trim()) {
      const q = query.q.trim();
      where.OR = [
        { title: { contains: q, mode: 'insensitive' } },
        { content: { contains: q, mode: 'insensitive' } },
        { business: { name: { contains: q, mode: 'insensitive' } } },
      ];
    }
    const [rows, total] = await Promise.all([
      this.prisma.proposal.findMany({
        where,
        include: PROPOSAL_INCLUDE,
        orderBy: { updatedAt: 'desc' },
        skip,
        take,
      }),
      this.prisma.proposal.count({ where }),
    ]);
    return paginated(
      rows.map((row) => this.map(row)),
      total,
      page,
      pageSize,
    );
  }

  async listByBusiness(businessId: string): Promise<ProposalSummary[]> {
    const business = await this.prisma.business.findUnique({
      where: { id: businessId },
      select: { id: true },
    });
    if (!business) {
      throw new NotFoundException('Negocio no encontrado');
    }
    const rows = await this.prisma.proposal.findMany({
      where: { businessId },
      include: PROPOSAL_INCLUDE,
      orderBy: { createdAt: 'desc' },
    });
    return rows.map((row) => this.map(row));
  }

  async getById(id: string): Promise<ProposalSummary> {
    const row = await this.prisma.proposal.findUnique({
      where: { id },
      include: PROPOSAL_INCLUDE,
    });
    if (!row) {
      throw new NotFoundException('Propuesta no encontrada');
    }
    return this.map(row);
  }

  async create(
    actorId: string,
    dto: CreateProposalDto,
  ): Promise<ProposalSummary> {
    const business = await this.requireBusiness(dto.businessId);
    if (dto.contactId) {
      await this.requireContactForBusiness(dto.contactId, dto.businessId);
    }
    const status = dto.status ?? 'DRAFT';
    const created = await this.prisma.proposal.create({
      data: {
        businessId: business.id,
        contactId: dto.contactId || null,
        ownerId: actorId,
        title: dto.title.trim(),
        content: dto.content.trim(),
        status,
        editedByUser: true,
        sentAt: status === 'SENT' ? new Date() : null,
      },
      include: PROPOSAL_INCLUDE,
    });
    await this.audit.log(actorId, 'proposal.created', 'Proposal', created.id, {
      businessId: dto.businessId,
    });
    return this.map(created);
  }

  async generate(
    actorId: string,
    dto: GenerateProposalDto,
  ): Promise<ProposalSummary> {
    const business = await this.prisma.business.findUnique({
      where: { id: dto.businessId },
      include: {
        category: { select: { name: true } },
        locations: {
          orderBy: [{ isPrimary: 'desc' }, { createdAt: 'asc' }],
          take: 1,
        },
        opportunities: {
          where: {
            isActive: true,
            ...(dto.opportunityIds && dto.opportunityIds.length > 0
              ? { id: { in: dto.opportunityIds } }
              : {}),
          },
          orderBy: { createdAt: 'desc' },
        },
      },
    });
    if (!business) {
      throw new NotFoundException('Negocio no encontrado');
    }
    let contact: {
      id: string;
      name: string | null;
      email: string | null;
      phone: string | null;
    } | null = null;
    if (dto.contactId) {
      contact = await this.requireContactForBusiness(
        dto.contactId,
        dto.businessId,
      );
    } else {
      contact = await this.prisma.contact.findFirst({
        where: { businessId: dto.businessId, isPrimary: true },
        select: { id: true, name: true, email: true, phone: true },
      });
    }
    const opportunities = business.opportunities;
    const tone = dto.tone ?? 'profesional';
    let title = `Propuesta de servicios para ${business.name}`;
    let content = '';
    let aiAnalysisId: string | null = null;

    try {
      const draft = await this.ai.draftProposal({
        business: {
          id: business.id,
          name: business.name,
          description: business.description,
          website: business.website,
          categoryName: business.category?.name ?? null,
          city: business.locations[0]?.city ?? null,
          department: business.locations[0]?.department ?? null,
        },
        opportunities: opportunities.map((opportunity) => ({
          title: opportunity.title,
          description: opportunity.description,
          evidence: opportunity.evidence,
          suggestedService: opportunity.suggestedService,
          potentialBenefit: opportunity.potentialBenefit,
        })),
        contactName: contact?.name ?? null,
        tone,
      });
      title = draft.title;
      content = draft.content;
      aiAnalysisId = draft.aiAnalysisId;
    } catch (error) {
      this.logger.warn(
        `No se pudo generar la propuesta con IA, se usa plantilla: ${
          error instanceof Error ? error.message : String(error)
        }`,
      );
      content = this.buildTemplate({
        businessName: business.name,
        contactName: contact?.name ?? null,
        city: business.locations[0]?.city ?? null,
        website: business.website,
        opportunities: opportunities.map((opportunity) => ({
          title: opportunity.title,
          description: opportunity.description,
          evidence: opportunity.evidence,
          suggestedService: opportunity.suggestedService,
          potentialBenefit: opportunity.potentialBenefit,
        })),
        tone,
      });
    }

    const created = await this.prisma.proposal.create({
      data: {
        businessId: dto.businessId,
        contactId: contact?.id ?? null,
        ownerId: actorId,
        aiAnalysisId,
        title: title.slice(0, 200),
        content,
        status: 'DRAFT',
        editedByUser: false,
      },
      include: PROPOSAL_INCLUDE,
    });
    await this.audit.log(actorId, 'proposal.generated', 'Proposal', created.id, {
      businessId: dto.businessId,
      aiAnalysisId,
      usedAi: Boolean(aiAnalysisId),
      tone,
    });
    return this.map(created);
  }

  async update(
    actorId: string,
    id: string,
    dto: UpdateProposalDto,
  ): Promise<ProposalSummary> {
    const existing = await this.prisma.proposal.findUnique({ where: { id } });
    if (!existing) {
      throw new NotFoundException('Propuesta no encontrada');
    }
    if (dto.contactId) {
      await this.requireContactForBusiness(dto.contactId, existing.businessId);
    }
    const contentChanged =
      dto.content !== undefined && dto.content.trim() !== existing.content;
    const titleChanged =
      dto.title !== undefined && dto.title.trim() !== existing.title;
    const updated = await this.prisma.proposal.update({
      where: { id },
      data: {
        ...(dto.contactId !== undefined
          ? { contactId: dto.contactId || null }
          : {}),
        ...(dto.title !== undefined ? { title: dto.title.trim() } : {}),
        ...(dto.content !== undefined ? { content: dto.content.trim() } : {}),
        ...(dto.status !== undefined ? { status: dto.status } : {}),
        ...(contentChanged || titleChanged ? { editedByUser: true } : {}),
        ...(dto.status === 'SENT' && !existing.sentAt
          ? { sentAt: new Date() }
          : {}),
      },
      include: PROPOSAL_INCLUDE,
    });
    await this.audit.log(actorId, 'proposal.updated', 'Proposal', id, {
      fields: Object.keys(dto),
      status: updated.status,
    });
    return this.map(updated);
  }

  async remove(actorId: string, id: string): Promise<{ ok: true }> {
    const existing = await this.prisma.proposal.findUnique({ where: { id } });
    if (!existing) {
      throw new NotFoundException('Propuesta no encontrada');
    }
    await this.prisma.proposal.delete({ where: { id } });
    await this.audit.log(actorId, 'proposal.deleted', 'Proposal', id, {
      businessId: existing.businessId,
    });
    return { ok: true };
  }

  private async requireBusiness(businessId: string) {
    const business = await this.prisma.business.findUnique({
      where: { id: businessId },
      select: { id: true },
    });
    if (!business) {
      throw new NotFoundException('Negocio no encontrado');
    }
    return business;
  }

  private async requireContactForBusiness(
    contactId: string,
    businessId: string,
  ) {
    const contact = await this.prisma.contact.findUnique({
      where: { id: contactId },
      select: {
        id: true,
        businessId: true,
        name: true,
        email: true,
        phone: true,
      },
    });
    if (!contact || contact.businessId !== businessId) {
      throw new BadRequestException(
        'El contacto seleccionado no pertenece al negocio',
      );
    }
    return contact;
  }

  private buildTemplate(input: {
    businessName: string;
    contactName: string | null;
    city: string | null;
    website: string | null;
    opportunities: Array<{
      title: string;
      description: string;
      evidence: string;
      suggestedService: string;
      potentialBenefit: string;
    }>;
    tone: string;
  }): string {
    const greeting = input.contactName
      ? `Hola ${input.contactName}:`
      : `Hola equipo de ${input.businessName}:`;
    const toneLine =
      input.tone === 'cercano'
        ? 'Esperamos que este mensaje te encuentre muy bien.'
        : input.tone === 'directo'
          ? 'Queremos compartirte una propuesta concreta de mejora para tu negocio.'
          : 'Recibe un cordial saludo. Nos ponemos en contacto para compartirte una propuesta de valor para tu negocio.';
    const context = input.city
      ? `Conocemos que ${input.businessName} opera en ${input.city}.`
      : `Analizamos la información pública disponible de ${input.businessName}.`;
    const opportunitiesSection =
      input.opportunities.length > 0
        ? input.opportunities
            .map(
              (opportunity, index) =>
                `${index + 1}. ${opportunity.title}\n   Observación: ${opportunity.description}\n   Evidencia: ${opportunity.evidence}\n   Servicio sugerido: ${opportunity.suggestedService}\n   Beneficio esperado: ${opportunity.potentialBenefit}`,
            )
            .join('\n\n')
        : `A partir de la información disponible identificamos espacio para fortalecer la presencia digital y optimizar procesos con servicios del catálogo: ${SERVICE_CATALOG.slice(0, 4).join('; ')}.`;
    return `# Propuesta de servicios para ${input.businessName}

${greeting}

${toneLine}

## Contexto
${context}${
      input.website
        ? ` Su sitio web actual es ${input.website}.`
        : ' No se registró un sitio web propio en las fuentes consultadas.'
    }

## Oportunidades identificadas
${opportunitiesSection}

## Enfoque de trabajo
1. Diagnóstico detallado y validación de la información con el negocio.
2. Definición de alcance, prioridades y entregables con la empresa.
3. Implementación por etapas con revisiones periódicas.
4. Acompañamiento y capacitación al equipo.

*Nota: los precios, plazos y alcance definitivos se ajustarán en una reunión de descubrimiento.*

## Próximos pasos
- Agendar una reunión breve para validar las oportunidades detectadas.
- Confirmar prioridades y responsables por parte del negocio.

Quedamos atentos a tus comentarios para avanzar.

Cordialmente,
Equipo comercial`;
  }

  private map(row: ProposalRow): ProposalSummary {
    return {
      id: row.id,
      businessId: row.businessId,
      business: row.business ?? undefined,
      contactId: row.contactId,
      contact: row.contact ?? null,
      ownerId: row.ownerId,
      aiAnalysisId: row.aiAnalysisId,
      title: row.title,
      content: row.content,
      status: row.status,
      editedByUser: row.editedByUser,
      sentAt: row.sentAt?.toISOString() ?? null,
      createdAt: row.createdAt.toISOString(),
      updatedAt: row.updatedAt.toISOString(),
    };
  }
}
