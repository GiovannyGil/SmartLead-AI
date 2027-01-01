import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import type {
  BusinessAnalysisDto,
  DigitalPresenceDto,
  OpportunityDto,
} from '@smartlead/shared-types';
import type { Prisma } from '../../generated/prisma/client';
import { PrismaService } from '../../database/prisma.service';
import { AuditService } from '../../common/services/audit.service';
import {
  WorkerClientService,
  type PresenceInspectionResult,
} from '../../common/services/worker-client.service';
import { normalizeText } from '../../common/utils/normalization';
import { ScoringService } from './scoring.service';

interface OpportunityDraft {
  title: string;
  description: string;
  evidence: string;
  suggestedService: string;
  potentialBenefit: string;
  confidence: 'LOW' | 'MEDIUM' | 'HIGH';
  missingInformation: string[];
}

@Injectable()
export class AnalysisService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly worker: WorkerClientService,
    private readonly scoring: ScoringService,
  ) {}

  async inspectPresence(
    actorId: string,
    businessId: string,
  ): Promise<DigitalPresenceDto> {
    const business = await this.requireBusiness(businessId);
    if (!business.website) {
      throw new BadRequestException(
        'El negocio no tiene un sitio web registrado para inspeccionar',
      );
    }
    const presence = await this.inspectAndStore(businessId, business.website);
    await this.audit.log(
      actorId,
      'business.presence_inspected',
      'Business',
      businessId,
      { presenceId: presence.id },
    );
    return presence;
  }

  async runAnalysis(
    actorId: string,
    businessId: string,
    analysisType:
      | 'DIGITAL_PRESENCE'
      | 'COMMERCIAL_DIAGNOSIS'
      | 'OPPORTUNITY'
      | 'GENERAL' = 'GENERAL',
  ): Promise<BusinessAnalysisDto> {
    const business = await this.requireBusiness(businessId);
    const analysis = await this.prisma.businessAnalysis.create({
      data: {
        businessId,
        analysisType,
        status: 'RUNNING',
        startedAt: new Date(),
      },
    });

    try {
      const warnings: string[] = [];
      let presence: DigitalPresenceDto | null = null;
      if (business.website) {
        try {
          presence = await this.inspectAndStore(businessId, business.website);
        } catch (error) {
          warnings.push(
            `No se pudo inspeccionar el sitio web: ${
              error instanceof Error ? error.message : String(error)
            }`,
          );
        }
      }
      const drafts = this.buildDeterministicOpportunities(business, presence);
      await this.prisma.$transaction(async (tx) => {
        await tx.opportunity.updateMany({
          where: { businessId, isActive: true },
          data: { isActive: false },
        });
        if (drafts.length > 0) {
          await tx.opportunity.createMany({
            data: drafts.map((draft) => ({
              businessId,
              analysisId: analysis.id,
              title: draft.title,
              description: draft.description,
              evidence: draft.evidence,
              suggestedService: draft.suggestedService,
              potentialBenefit: draft.potentialBenefit,
              confidence: draft.confidence,
              missingInformation: draft.missingInformation,
              isActive: true,
            })),
          });
        }
        const summary = this.summarize(business, presence, drafts);
        await tx.businessAnalysis.update({
          where: { id: analysis.id },
          data: {
            status: 'COMPLETED',
            completedAt: new Date(),
            result: {
              summary,
              presenceId: presence?.id ?? null,
              opportunitiesCount: drafts.length,
              warnings,
            } as unknown as Prisma.InputJsonValue,
          },
        });
        if (
          business.leadStatus === 'NEW' ||
          business.leadStatus === 'PENDING_ANALYSIS'
        ) {
          await tx.business.update({
            where: { id: businessId },
            data: { leadStatus: 'ANALYZED' },
          });
        }
      });

      try {
        await this.scoring.scoreBusiness(businessId);
      } catch (error) {
        warnings.push(
          `No se pudo calcular el scoring automáticamente: ${
            error instanceof Error ? error.message : String(error)
          }`,
        );
        await this.prisma.businessAnalysis.update({
          where: { id: analysis.id },
          data: {
            result: {
              summary: this.summarize(business, presence, drafts),
              presenceId: presence?.id ?? null,
              opportunitiesCount: drafts.length,
              warnings,
            } as unknown as Prisma.InputJsonValue,
          },
        });
      }

      await this.audit.log(actorId, 'business.analyzed', 'Business', businessId, {
        analysisId: analysis.id,
        opportunities: drafts.length,
      });
      return this.getAnalysis(analysis.id);
    } catch (error) {
      await this.prisma.businessAnalysis.update({
        where: { id: analysis.id },
        data: {
          status: 'FAILED',
          error:
            error instanceof Error ? error.message.slice(0, 1000) : 'Error desconocido',
          completedAt: new Date(),
        },
      });
      throw error;
    }
  }

  async listAnalyses(businessId: string): Promise<BusinessAnalysisDto[]> {
    await this.requireBusiness(businessId);
    const analyses = await this.prisma.businessAnalysis.findMany({
      where: { businessId },
      orderBy: { createdAt: 'desc' },
      take: 30,
      include: { opportunities: { orderBy: { createdAt: 'desc' } } },
    });
    return analyses.map((analysis) => this.mapAnalysis(analysis));
  }

  async getAnalysis(id: string): Promise<BusinessAnalysisDto> {
    const analysis = await this.prisma.businessAnalysis.findUnique({
      where: { id },
      include: {
        business: { select: { id: true, name: true } },
        opportunities: { orderBy: { createdAt: 'desc' } },
      },
    });
    if (!analysis) {
      throw new NotFoundException('Análisis no encontrado');
    }
    const mapped = this.mapAnalysis(analysis);
    mapped.business = analysis.business;
    return mapped;
  }

  async listOpportunities(businessId: string): Promise<OpportunityDto[]> {
    await this.requireBusiness(businessId);
    const opportunities = await this.prisma.opportunity.findMany({
      where: { businessId },
      orderBy: [{ isActive: 'desc' }, { createdAt: 'desc' }],
    });
    return opportunities.map((opportunity) => this.mapOpportunity(opportunity));
  }

  async overview(): Promise<{
    recentAnalyses: BusinessAnalysisDto[];
    recentOpportunities: OpportunityDto[];
    counts: {
      totalAnalyses: number;
      completedAnalyses: number;
      activeOpportunities: number;
      highConfidenceOpportunities: number;
    };
  }> {
    const [analyses, opportunities, totalAnalyses, completedAnalyses, activeOpportunities, highConfidenceOpportunities] =
      await Promise.all([
        this.prisma.businessAnalysis.findMany({
          orderBy: { createdAt: 'desc' },
          take: 15,
          include: {
            business: { select: { id: true, name: true } },
            opportunities: true,
          },
        }),
        this.prisma.opportunity.findMany({
          where: { isActive: true },
          orderBy: { createdAt: 'desc' },
          take: 20,
          include: { business: { select: { id: true, name: true } } },
        }),
        this.prisma.businessAnalysis.count(),
        this.prisma.businessAnalysis.count({ where: { status: 'COMPLETED' } }),
        this.prisma.opportunity.count({ where: { isActive: true } }),
        this.prisma.opportunity.count({
          where: { isActive: true, confidence: 'HIGH' },
        }),
      ]);
    return {
      recentAnalyses: analyses.map((analysis) => {
        const dto = this.mapAnalysis(analysis);
        dto.business = analysis.business;
        return dto;
      }),
      recentOpportunities: opportunities.map((opportunity) => ({
        ...this.mapOpportunity(opportunity),
        business: opportunity.business,
      })),
      counts: {
        totalAnalyses,
        completedAnalyses,
        activeOpportunities,
        highConfidenceOpportunities,
      },
    };
  }

  async recentPresenceForBusiness(
    businessId: string,
  ): Promise<DigitalPresenceDto | null> {
    const presence = await this.prisma.digitalPresence.findFirst({
      where: { businessId },
      orderBy: { inspectedAt: 'desc' },
    });
    return presence ? this.mapPresence(presence) : null;
  }

  private async inspectAndStore(
    businessId: string,
    website: string,
  ): Promise<DigitalPresenceDto> {
    const result: PresenceInspectionResult =
      await this.worker.inspectPresence(website);
    const presence = await this.prisma.digitalPresence.create({
      data: {
        businessId,
        inspectedUrl: result.inspectedUrl || website,
        reachable: result.reachable,
        httpsEnabled: result.httpsEnabled,
        responsive: result.responsive,
        mobileFriendly: result.mobileFriendly,
        hasContactInfo: result.hasContactInfo,
        hasForms: result.hasForms,
        hasCatalog: result.hasCatalog,
        hasOnlineMenu: result.hasOnlineMenu,
        hasReservations: result.hasReservations,
        hasOnlineOrders: result.hasOnlineOrders,
        performanceScore: result.performanceScore,
        accessibilityScore: result.accessibilityScore,
        detectedTechnologies: result.detectedTechnologies ?? [],
        evidence: (result.evidence ?? {}) as unknown as Prisma.InputJsonValue,
      },
    });
    return this.mapPresence(presence);
  }

  private buildDeterministicOpportunities(
    business: {
      name: string;
      website: string | null;
      description: string | null;
      category: { name: string } | null;
    },
    presence: DigitalPresenceDto | null,
  ): OpportunityDraft[] {
    const drafts: OpportunityDraft[] = [];
    const category = normalizeText(business.category?.name ?? '');
    const hasWebsite = Boolean(business.website);

    if (!hasWebsite) {
      drafts.push({
        title: 'Presencia web propia',
        description: `No se registró sitio web para ${business.name}. Un sitio propio permite presentar servicios, captar solicitudes y centralizar la información del negocio.`,
        evidence:
          'La ficha del negocio no tiene sitio web registrado en las fuentes consultadas.',
        suggestedService: 'Desarrollo de páginas y aplicaciones web',
        potentialBenefit:
          'Aumentar la visibilidad en línea y habilitar canales de contacto directos.',
        confidence: 'MEDIUM',
        missingInformation: [
          'Confirmar si el negocio cuenta con presencia en redes o directorios',
          'Identificar el público objetivo principal',
        ],
      });
    }

    if (presence) {
      if (presence.reachable === false) {
        drafts.push({
          title: 'Sitio web no disponible',
          description:
            'El sitio web registrado no respondió durante la inspección técnica. Recuperar o reemplazar el sitio evita perder clientes que llegan desde búsquedas.',
          evidence: `La inspección de ${presence.inspectedUrl} no obtuvo una respuesta válida.`,
          suggestedService: 'Desarrollo de páginas y aplicaciones web',
          potentialBenefit:
            'Restablecer la presencia digital y evitar la pérdida de oportunidades de contacto.',
          confidence: 'HIGH',
          missingInformation: [
            'Verificar si el dominio está vigente y quién administra el sitio',
          ],
        });
      } else if (presence.reachable) {
        if (presence.httpsEnabled === false) {
          drafts.push({
            title: 'Migración a conexión segura (HTTPS)',
            description:
              'El sitio responde sin HTTPS. Activar certificado y redirección segura mejora la confianza de los visitantes y el posicionamiento.',
            evidence: `El sitio ${presence.inspectedUrl} respondió sin conexión cifrada.`,
            suggestedService: 'Desarrollo de páginas y aplicaciones web',
            potentialBenefit:
              'Mayor confianza del usuario y mejor posicionamiento en buscadores.',
            confidence: 'HIGH',
            missingInformation: [],
          });
        }
        if (presence.responsive === false || presence.mobileFriendly === false) {
          drafts.push({
            title: 'Diseño adaptable a dispositivos móviles',
            description:
              'La página no presenta indicios de diseño adaptable. La mayoría del tráfico local proviene de teléfonos móviles, por lo que la experiencia actual puede estar afectando la conversión.',
            evidence:
              'No se detectaron meta viewport ni estilos adaptativos suficientes durante la inspección.',
            suggestedService: 'Desarrollo de páginas y aplicaciones web',
            potentialBenefit:
              'Mejorar la experiencia móvil y reducir el abandono de visitantes.',
            confidence: 'HIGH',
            missingInformation: ['Analizar métricas actuales de tráfico y conversión'],
          });
        }
        if (presence.hasContactInfo === false && presence.hasForms === false) {
          drafts.push({
            title: 'Canales digitales de contacto',
            description:
              'El sitio no muestra información de contacto ni formularios claros. Facilitar la comunicación con clientes potenciales es una mejora directa.',
            evidence:
              'No se encontraron enlaces mailto/tel, datos de contacto visibles ni formularios en la página inspeccionada.',
            suggestedService: 'Integraciones entre plataformas y servicios',
            potentialBenefit:
              'Convertir visitantes en solicitudes y medir el origen de cada contacto.',
            confidence: 'MEDIUM',
            missingInformation: ['Definir el canal de contacto preferido por el negocio'],
          });
        }
        if (presence.hasForms === false) {
          drafts.push({
            title: 'Formulario de captación de solicitudes',
            description:
              'Incorporar un formulario con almacenamiento o notificación centralizada permite responder más rápido a clientes interesados.',
            evidence:
              'No se detectaron formularios en la página inspeccionada.',
            suggestedService: 'Automatización de procesos empresariales',
            potentialBenefit:
              'Capturar solicitudes de forma ordenada y automatizar su seguimiento.',
            confidence: 'MEDIUM',
            missingInformation: ['Definir responsables y tiempos de respuesta'],
          });
        }
        if (presence.hasCatalog === false) {
          drafts.push({
            title: 'Catálogo digital de productos y servicios',
            description:
              'Un catálogo actualizado en el sitio permite que los clientes conozcan la oferta sin depender de mensajería manual.',
            evidence:
              'No se identificó una sección o enlace de catálogo en la inspección.',
            suggestedService: 'Desarrollo de páginas y aplicaciones web',
            potentialBenefit:
              'Reducir consultas repetitivas y presentar la oferta de forma profesional.',
            confidence: 'LOW',
            missingInformation: [
              'Confirmar si el negocio cuenta con catálogo vigente',
              'Cantidad de productos o servicios a publicar',
            ],
          });
        }
        if (
          presence.performanceScore !== null &&
          presence.performanceScore < 60
        ) {
          drafts.push({
            title: 'Optimización del rendimiento del sitio',
            description:
              'La página presenta señales de carga lenta o recursos pesados. Optimizar imágenes, scripts y tiempos de respuesta mejora la experiencia y la retención.',
            evidence: `Puntuación técnica estimada de rendimiento: ${presence.performanceScore}/100.`,
            suggestedService: 'Desarrollo de páginas y aplicaciones web',
            potentialBenefit:
              'Cargar más rápido, reducir abandono y mejorar el posicionamiento.',
            confidence: 'MEDIUM',
            missingInformation: ['Medir tiempos reales con herramientas de laboratorio'],
          });
        }
        if (
          presence.accessibilityScore !== null &&
          presence.accessibilityScore < 70
        ) {
          drafts.push({
            title: 'Mejora de accesibilidad web',
            description:
              'El sitio presenta oportunidades de accesibilidad (etiquetas alternativas, jerarquía de títulos, idioma declarado). Mejorar estos aspectos amplía el alcance y cumple buenas prácticas.',
            evidence: `Puntuación técnica estimada de accesibilidad: ${presence.accessibilityScore}/100.`,
            suggestedService: 'Desarrollo de páginas y aplicaciones web',
            potentialBenefit:
              'Ampliar el público alcanzable y mejorar la calidad técnica del sitio.',
            confidence: 'LOW',
            missingInformation: ['Ejecutar auditoría WCAG detallada con un especialista'],
          });
        }
        if (this.isFoodCategory(category) && presence.hasOnlineMenu === false) {
          drafts.push({
            title: 'Menú digital consultable',
            description:
              'El negocio de alimentos no muestra un menú digital en su sitio. Un menú actualizado reduce preguntas por mensajería y mejora la presentación.',
            evidence:
              'No se detectaron enlaces o secciones de menú en la página inspeccionada.',
            suggestedService: 'Desarrollo de páginas y aplicaciones web',
            potentialBenefit:
              'Mejorar la experiencia del cliente y disminuir consultas operativas.',
            confidence: 'MEDIUM',
            missingInformation: ['Consolidar la oferta y precios vigentes'],
          });
        }
        if (
          this.isLodgingCategory(category) &&
          presence.hasReservations === false
        ) {
          drafts.push({
            title: 'Reservas en línea',
            description:
              'El negocio de alojamiento no presenta un mecanismo de reserva en línea. Habilitar reservas reduce la dependencia de mensajería y captura demanda fuera de horario.',
            evidence:
              'No se detectaron secciones o enlaces de reserva en la inspección.',
            suggestedService: 'Desarrollo de páginas y aplicaciones web',
            potentialBenefit:
              'Recibir solicitudes de reserva 24/7 y organizar la disponibilidad.',
            confidence: 'MEDIUM',
            missingInformation: [
              'Definir política de reservas y disponibilidad',
              'Confirmar integración con pasarela de pago',
            ],
          });
        }
        if (
          this.isRetailCategory(category) &&
          presence.hasOnlineOrders === false
        ) {
          drafts.push({
            title: 'Pedidos en línea',
            description:
              'El comercio no muestra un canal de pedidos en línea. Implementar un flujo de pedidos puede ampliar su alcance y ordenar la operación.',
            evidence:
              'No se detectaron enlaces o secciones de pedidos en la página inspeccionada.',
            suggestedService: 'Desarrollo de páginas y aplicaciones web',
            potentialBenefit:
              'Ampliar el alcance de ventas y reducir la carga operativa manual.',
            confidence: 'LOW',
            missingInformation: [
              'Definir catálogo, precios y logística de entrega',
              'Confirmar medios de pago aceptados',
            ],
          });
        }
        if (drafts.length === 0) {
          drafts.push({
            title: 'Automatización de procesos comerciales',
            description:
              'El sitio web presenta una base digital funcional; el siguiente paso es conectar la captación de clientes con seguimiento y automatización interna.',
            evidence:
              'La inspección técnica no encontró carencias críticas evidentes en el sitio web.',
            suggestedService: 'Automatización de procesos empresariales',
            potentialBenefit:
              'Aprovechar mejor el sitio actual y reducir trabajo manual en ventas y atención.',
            confidence: 'LOW',
            missingInformation: [
              'Entrevistar al negocio para identificar procesos repetitivos',
            ],
          });
        }
      }
    }

    return drafts;
  }

  private isFoodCategory(category: string): boolean {
    return /(restaurant|cafeter|bar|comida|food|panader|reposter|helader|comida rapida|mesa)/.test(
      category,
    );
  }

  private isLodgingCategory(category: string): boolean {
    return /(hotel|hostal|hostel|alojamiento|posada|finca|caban|turism|apartahotel)/.test(
      category,
    );
  }

  private isRetailCategory(category: string): boolean {
    return /(tienda|comercio|almacen|supermercado|minimercado|boutique|ferreter|farmacia|retail)/.test(
      category,
    );
  }

  private summarize(
    business: { name: string; website: string | null; category: { name: string } | null },
    presence: DigitalPresenceDto | null,
    drafts: OpportunityDraft[],
  ): string {
    const parts: string[] = [];
    parts.push(
      `${business.name}${
        business.category ? ` (${business.category.name})` : ''
      }`,
    );
    if (business.website) {
      parts.push(
        presence
          ? `Sitio web inspeccionado (${presence.inspectedUrl}), ${
              presence.reachable ? 'accesible' : 'no accesible'
            }.`
          : 'Sitio web registrado pero no inspeccionado.',
      );
    } else {
      parts.push('Sin sitio web registrado.');
    }
    parts.push(
      drafts.length > 0
        ? `Se identificaron ${drafts.length} oportunidad(es) comercial(es) con evidencia asociada.`
        : 'No se identificaron oportunidades con la evidencia disponible.',
    );
    return parts.join(' ');
  }

  private async requireBusiness(businessId: string) {
    const business = await this.prisma.business.findUnique({
      where: { id: businessId },
      include: { category: { select: { name: true } } },
    });
    if (!business) {
      throw new NotFoundException('Negocio no encontrado');
    }
    return business;
  }

  private mapPresence(presence: {
    id: string;
    businessId: string;
    inspectedUrl: string;
    reachable: boolean | null;
    httpsEnabled: boolean | null;
    responsive: boolean | null;
    mobileFriendly: boolean | null;
    hasContactInfo: boolean | null;
    hasForms: boolean | null;
    hasCatalog: boolean | null;
    hasOnlineMenu: boolean | null;
    hasReservations: boolean | null;
    hasOnlineOrders: boolean | null;
    performanceScore: number | null;
    accessibilityScore: number | null;
    detectedTechnologies: string[];
    evidence: Prisma.JsonValue | null;
    inspectedAt: Date;
    createdAt: Date;
  }): DigitalPresenceDto {
    return {
      id: presence.id,
      businessId: presence.businessId,
      inspectedUrl: presence.inspectedUrl,
      reachable: presence.reachable,
      httpsEnabled: presence.httpsEnabled,
      responsive: presence.responsive,
      mobileFriendly: presence.mobileFriendly,
      hasContactInfo: presence.hasContactInfo,
      hasForms: presence.hasForms,
      hasCatalog: presence.hasCatalog,
      hasOnlineMenu: presence.hasOnlineMenu,
      hasReservations: presence.hasReservations,
      hasOnlineOrders: presence.hasOnlineOrders,
      performanceScore: presence.performanceScore,
      accessibilityScore: presence.accessibilityScore,
      detectedTechnologies: presence.detectedTechnologies,
      evidence: presence.evidence as DigitalPresenceDto['evidence'],
      inspectedAt: presence.inspectedAt.toISOString(),
      createdAt: presence.createdAt.toISOString(),
    };
  }

  private mapOpportunity(opportunity: {
    id: string;
    businessId: string;
    analysisId: string | null;
    title: string;
    description: string;
    evidence: string;
    suggestedService: string;
    potentialBenefit: string;
    confidence: 'LOW' | 'MEDIUM' | 'HIGH';
    missingInformation: string[];
    isActive: boolean;
    createdAt: Date;
    updatedAt: Date;
  }): OpportunityDto {
    return {
      id: opportunity.id,
      businessId: opportunity.businessId,
      analysisId: opportunity.analysisId,
      title: opportunity.title,
      description: opportunity.description,
      evidence: opportunity.evidence,
      suggestedService: opportunity.suggestedService,
      potentialBenefit: opportunity.potentialBenefit,
      confidence: opportunity.confidence,
      missingInformation: opportunity.missingInformation,
      isActive: opportunity.isActive,
      createdAt: opportunity.createdAt.toISOString(),
      updatedAt: opportunity.updatedAt.toISOString(),
    };
  }

  private mapAnalysis(analysis: {
    id: string;
    businessId: string;
    analysisType: string;
    status: string;
    result: Prisma.JsonValue | null;
    error: string | null;
    startedAt: Date | null;
    completedAt: Date | null;
    createdAt: Date;
    updatedAt: Date;
    opportunities?: Array<{
      id: string;
      businessId: string;
      analysisId: string | null;
      title: string;
      description: string;
      evidence: string;
      suggestedService: string;
      potentialBenefit: string;
      confidence: 'LOW' | 'MEDIUM' | 'HIGH';
      missingInformation: string[];
      isActive: boolean;
      createdAt: Date;
      updatedAt: Date;
    }>;
  }): BusinessAnalysisDto {
    return {
      id: analysis.id,
      businessId: analysis.businessId,
      analysisType: analysis.analysisType,
      status: analysis.status,
      result: analysis.result as BusinessAnalysisDto['result'],
      error: analysis.error,
      startedAt: analysis.startedAt?.toISOString() ?? null,
      completedAt: analysis.completedAt?.toISOString() ?? null,
      createdAt: analysis.createdAt.toISOString(),
      updatedAt: analysis.updatedAt.toISOString(),
      ...(analysis.opportunities
        ? {
            opportunities: analysis.opportunities.map((opportunity) =>
              this.mapOpportunity(opportunity),
            ),
          }
        : {}),
    };
  }
}
