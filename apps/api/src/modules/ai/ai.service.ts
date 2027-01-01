import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  CONFIDENCE_LEVELS,
  SERVICE_CATALOG,
  type AIAnalysisType,
  type ConfidenceLevel,
} from '@smartlead/shared-constants';
import type {
  AIAnalysisDto,
  AIAnalysisResponse,
  AIOpportunityDraft,
  AIStatusResponse,
  ModelConfigurationDto,
  OpportunityDto,
} from '@smartlead/shared-types';
import type { Prisma } from '../../generated/prisma/client';
import { PrismaService } from '../../database/prisma.service';
import { AuditService } from '../../common/services/audit.service';
import { WorkerClientService } from '../../common/services/worker-client.service';
import { OllamaClient, parseJsonObject } from './ollama.client';
import type {
  CreateModelConfigurationDto,
  UpdateModelConfigurationDto,
} from './dto/ai.dto';

interface ResolvedModel {
  configId: string | null;
  baseUrl: string;
  model: string;
  temperature: number;
  maxTokens: number | null;
  timeoutMs: number;
}

const SYSTEM_PROMPT = `Eres un analista comercial de una empresa de servicios de tecnología en Colombia.
Analiza ÚNICAMENTE la información suministrada. No inventes datos, teléfonos, correos, cifras ni hechos que no estén presentes.
Cuando falte información, indícalo explícitamente en "missingInformation".
Toda oportunidad debe tener evidencia concreta tomada de los datos entregados.
Responde SIEMPRE con un único objeto JSON válido, sin texto adicional ni bloques de código.`;

@Injectable()
export class AiService {
  private readonly defaultBaseUrl: string;
  private readonly defaultModel: string;

  constructor(
    private readonly prisma: PrismaService,
    private readonly config: ConfigService,
    private readonly audit: AuditService,
    private readonly ollama: OllamaClient,
    private readonly worker: WorkerClientService,
  ) {
    this.defaultBaseUrl = config
      .getOrThrow<string>('OLLAMA_BASE_URL')
      .replace(/\/+$/, '');
    this.defaultModel = config.get<string>('OLLAMA_MODEL', '').trim();
  }

  // -------------------------------------------------------------------------
  // Configuraciones de modelo
  // -------------------------------------------------------------------------

  async listModels(): Promise<ModelConfigurationDto[]> {
    const configs = await this.prisma.modelConfiguration.findMany({
      orderBy: [{ isDefault: 'desc' }, { createdAt: 'asc' }],
    });
    return configs.map((config) => this.mapModelConfig(config));
  }

  async createModel(
    actorId: string,
    dto: CreateModelConfigurationDto,
  ): Promise<ModelConfigurationDto> {
    const name = dto.name.trim();
    const existing = await this.prisma.modelConfiguration.findUnique({
      where: { name },
    });
    if (existing) {
      throw new ConflictException('Ya existe una configuración con ese nombre');
    }
    const created = await this.prisma.$transaction(async (tx) => {
      if (dto.isDefault) {
        await tx.modelConfiguration.updateMany({
          data: { isDefault: false },
        });
      }
      return tx.modelConfiguration.create({
        data: {
          name,
          provider: 'ollama',
          baseUrl: dto.baseUrl?.replace(/\/+$/, '') || this.defaultBaseUrl,
          model: dto.model.trim(),
          temperature: dto.temperature ?? 0.2,
          maxTokens: dto.maxTokens ?? null,
          timeoutMs: dto.timeoutMs ?? 60000,
          isActive: dto.isActive ?? true,
          isDefault: dto.isDefault ?? false,
        },
      });
    });
    await this.audit.log(actorId, 'ai.model_config_created', 'ModelConfiguration', created.id, {
      name: created.name,
      model: created.model,
    });
    return this.mapModelConfig(created);
  }

  async updateModel(
    actorId: string,
    id: string,
    dto: UpdateModelConfigurationDto,
  ): Promise<ModelConfigurationDto> {
    const existing = await this.prisma.modelConfiguration.findUnique({
      where: { id },
    });
    if (!existing) {
      throw new NotFoundException('Configuración de modelo no encontrada');
    }
    if (dto.name && dto.name.trim() !== existing.name) {
      const duplicate = await this.prisma.modelConfiguration.findUnique({
        where: { name: dto.name.trim() },
      });
      if (duplicate) {
        throw new ConflictException('Ya existe una configuración con ese nombre');
      }
    }
    const updated = await this.prisma.$transaction(async (tx) => {
      if (dto.isDefault) {
        await tx.modelConfiguration.updateMany({
          where: { id: { not: id } },
          data: { isDefault: false },
        });
      }
      return tx.modelConfiguration.update({
        where: { id },
        data: {
          ...(dto.name !== undefined ? { name: dto.name.trim() } : {}),
          ...(dto.baseUrl !== undefined
            ? { baseUrl: dto.baseUrl.replace(/\/+$/, '') }
            : {}),
          ...(dto.model !== undefined ? { model: dto.model.trim() } : {}),
          ...(dto.temperature !== undefined
            ? { temperature: dto.temperature }
            : {}),
          ...(dto.maxTokens !== undefined ? { maxTokens: dto.maxTokens } : {}),
          ...(dto.timeoutMs !== undefined ? { timeoutMs: dto.timeoutMs } : {}),
          ...(dto.isActive !== undefined ? { isActive: dto.isActive } : {}),
          ...(dto.isDefault !== undefined ? { isDefault: dto.isDefault } : {}),
        },
      });
    });
    await this.audit.log(actorId, 'ai.model_config_updated', 'ModelConfiguration', id, {
      fields: Object.keys(dto),
    });
    return this.mapModelConfig(updated);
  }

  async removeModel(actorId: string, id: string): Promise<{ ok: true }> {
    const existing = await this.prisma.modelConfiguration.findUnique({
      where: { id },
    });
    if (!existing) {
      throw new NotFoundException('Configuración de modelo no encontrada');
    }
    await this.prisma.modelConfiguration.delete({ where: { id } });
    await this.audit.log(actorId, 'ai.model_config_deleted', 'ModelConfiguration', id, {
      name: existing.name,
    });
    return { ok: true };
  }

  async getStatus(): Promise<AIStatusResponse> {
    const resolved = await this.resolveModel();
    const baseUrl = resolved?.baseUrl ?? this.defaultBaseUrl;
    const configuredModel = resolved?.model ?? this.defaultModel;
    const tags = await this.ollama.listModels(baseUrl);
    const activeConfig = resolved?.configId
      ? await this.prisma.modelConfiguration.findUnique({
          where: { id: resolved.configId },
        })
      : null;
    let detail = tags.detail;
    if (tags.available) {
      if (!configuredModel) {
        detail =
          'Ollama está disponible pero no hay modelo configurado. Crea una configuración de modelo o define OLLAMA_MODEL.';
      } else if (!this.isModelInstalled(configuredModel, tags.installedModels)) {
        detail = `El modelo "${configuredModel}" no está instalado en Ollama. Instálalo con ollama pull ${configuredModel} o selecciona otro.`;
      } else {
        detail = `Modelo "${configuredModel}" listo`;
      }
    }
    return {
      available:
        tags.available &&
        Boolean(configuredModel) &&
        this.isModelInstalled(configuredModel, tags.installedModels),
      baseUrl,
      configuredModel,
      installedModels: tags.installedModels,
      activeConfig: activeConfig ? this.mapModelConfig(activeConfig) : null,
      detail,
    };
  }

  // -------------------------------------------------------------------------
  // Analisis de negocio con IA
  // -------------------------------------------------------------------------

  async analyzeBusiness(
    actorId: string,
    businessId: string,
    type: AIAnalysisType = 'BUSINESS_DIAGNOSIS',
  ): Promise<AIAnalysisResponse> {
    const business = await this.prisma.business.findUnique({
      where: { id: businessId },
      include: {
        category: { select: { name: true } },
        locations: {
          orderBy: [{ isPrimary: 'desc' }, { createdAt: 'asc' }],
          take: 1,
        },
        opportunities: {
          where: { isActive: true },
          select: { title: true, evidence: true, suggestedService: true },
        },
        digitalPresence: {
          orderBy: { inspectedAt: 'desc' },
          take: 1,
        },
        contacts: { select: { type: true, verificationStatus: true } },
        sources: { select: { sourceType: true, provider: true } },
        leadScores: {
          where: { isCurrent: true },
          take: 1,
          select: { score: true, explanation: true },
        },
      },
    });
    if (!business) {
      throw new NotFoundException('Negocio no encontrado');
    }
    const model = await this.resolveModelOrThrow();
    const userPrompt = this.buildBusinessPrompt(business, type);
    const startedAt = Date.now();
    const aiAnalysis = await this.prisma.aIAnalysis.create({
      data: {
        businessId,
        modelConfigurationId: model.configId,
        type,
        status: 'RUNNING',
        prompt: userPrompt,
      },
    });

    try {
      const result = await this.ollama.chat({
        baseUrl: model.baseUrl,
        model: model.model,
        systemPrompt: SYSTEM_PROMPT,
        userPrompt,
        temperature: model.temperature,
        maxTokens: model.maxTokens,
        timeoutMs: model.timeoutMs,
      });
      const parsed = parseJsonObject(result.content);
      const structured = this.normalizeAiResponse(parsed, result.model);
      const durationMs = Date.now() - startedAt;

      const { businessAnalysis, opportunities } = await this.prisma.$transaction(
        async (tx) => {
          await tx.aIAnalysis.update({
            where: { id: aiAnalysis.id },
            data: {
              status: 'COMPLETED',
              response: structured as unknown as Prisma.InputJsonValue,
              durationMs,
              completedAt: new Date(),
              modelConfigurationId: model.configId,
            },
          });
          const analysis = await tx.businessAnalysis.create({
            data: {
              businessId,
              analysisType:
                type === 'OPPORTUNITY_DETECTION'
                  ? 'OPPORTUNITY'
                  : type === 'BUSINESS_DIAGNOSIS'
                    ? 'COMMERCIAL_DIAGNOSIS'
                    : 'GENERAL',
              status: 'COMPLETED',
              startedAt: new Date(startedAt),
              completedAt: new Date(),
              result: {
                summary: structured.summary,
                classification: structured.classification,
                informationSufficiency: structured.informationSufficiency,
                missingInformation: structured.missingInformation,
                aiAnalysisId: aiAnalysis.id,
                model: result.model,
              } as unknown as Prisma.InputJsonValue,
            },
          });
          let createdOpportunities: OpportunityDto[] = [];
          if (structured.opportunities.length > 0) {
            await tx.opportunity.updateMany({
              where: { businessId, isActive: true },
              data: { isActive: false },
            });
            for (const draft of structured.opportunities) {
              const created = await tx.opportunity.create({
                data: {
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
                },
              });
              createdOpportunities.push(this.mapOpportunity(created));
            }
          } else {
            createdOpportunities = (
              await tx.opportunity.findMany({
                where: { businessId, isActive: true },
                orderBy: { createdAt: 'desc' },
              })
            ).map((opportunity) => this.mapOpportunity(opportunity));
          }
          return {
            businessAnalysis: analysis,
            opportunities: createdOpportunities,
          };
        },
      );

      await this.audit.log(actorId, 'ai.business_analyzed', 'Business', businessId, {
        aiAnalysisId: aiAnalysis.id,
        type,
        model: result.model,
        opportunities: opportunities.length,
      });

      return {
        analysisId: businessAnalysis.id,
        businessAnalysisId: businessAnalysis.id,
        aiAnalysisId: aiAnalysis.id,
        type,
        summary: structured.summary,
        classification: structured.classification,
        informationSufficiency: structured.informationSufficiency,
        opportunities,
        missingInformation: structured.missingInformation,
        model: result.model,
        durationMs,
      };
    } catch (error) {
      const message =
        error instanceof Error ? error.message : 'Error desconocido al invocar Ollama';
      await this.prisma.aIAnalysis.update({
        where: { id: aiAnalysis.id },
        data: {
          status: 'FAILED',
          error: message.slice(0, 1000),
          durationMs: Date.now() - startedAt,
          completedAt: new Date(),
        },
      });
      throw new BadRequestException(
        `No se pudo completar el análisis con IA: ${message}`,
      );
    }
  }

  async listBusinessAiAnalyses(businessId: string): Promise<AIAnalysisDto[]> {
    const business = await this.prisma.business.findUnique({
      where: { id: businessId },
      select: { id: true },
    });
    if (!business) {
      throw new NotFoundException('Negocio no encontrado');
    }
    const analyses = await this.prisma.aIAnalysis.findMany({
      where: { businessId },
      orderBy: { createdAt: 'desc' },
      take: 20,
    });
    return analyses.map((analysis) => this.mapAiAnalysis(analysis));
  }

  async listRecentAiAnalyses(): Promise<AIAnalysisDto[]> {
    const analyses = await this.prisma.aIAnalysis.findMany({
      orderBy: { createdAt: 'desc' },
      take: 30,
      include: { business: { select: { id: true, name: true } } },
    });
    return analyses.map((analysis) => ({
      ...this.mapAiAnalysis(analysis),
      business: analysis.business,
    }));
  }

  /** Borrador de propuesta con IA; lanza error si Ollama no está disponible. */
  async draftProposal(input: {
    business: {
      id: string;
      name: string;
      description: string | null;
      website: string | null;
      categoryName: string | null;
      city: string | null;
      department: string | null;
    };
    opportunities: Array<{
      title: string;
      description: string;
      evidence: string;
      suggestedService: string;
      potentialBenefit: string;
    }>;
    contactName: string | null;
    tone: string;
  }): Promise<{ title: string; content: string; aiAnalysisId: string; model: string }> {
    const model = await this.resolveModelOrThrow();
    const startedAt = Date.now();
    const prompt = `Redacta un borrador de propuesta comercial personalizada en español para el siguiente negocio.
Tono solicitado: ${input.tone}.
No inventes precios, plazos, datos de contacto ni compromisos. Si hace falta un dato, usa marcadores entre corchetes como [precio estimado] o [tiempo estimado].
La propuesta debe incluir: título, saludo, contexto del negocio basado en la evidencia, oportunidades detectadas, servicios sugeridos del catálogo, enfoque de trabajo, próximos pasos y cierre.
Catálogo de servicios disponibles: ${SERVICE_CATALOG.join('; ')}.

Datos del negocio:
${JSON.stringify(input, null, 2)}

Responde SOLO con este JSON:
{"title": "string", "content": "string con el cuerpo completo de la propuesta en texto plano o markdown"}`;
    const aiAnalysis = await this.prisma.aIAnalysis.create({
      data: {
        businessId: input.business.id,
        modelConfigurationId: model.configId,
        type: 'PROPOSAL_DRAFT',
        status: 'RUNNING',
        prompt,
      },
    });
    try {
      const result = await this.ollama.chat({
        baseUrl: model.baseUrl,
        model: model.model,
        systemPrompt: SYSTEM_PROMPT,
        userPrompt: prompt,
        temperature: model.temperature,
        maxTokens: model.maxTokens,
        timeoutMs: model.timeoutMs,
      });
      const parsed = parseJsonObject(result.content);
      const title =
        typeof parsed.title === 'string' && parsed.title.trim()
          ? parsed.title.trim().slice(0, 200)
          : `Propuesta de servicios para ${input.business.name}`;
      const content =
        typeof parsed.content === 'string' ? parsed.content.trim() : '';
      if (!content) {
        throw new Error('El modelo no devolvió el contenido de la propuesta');
      }
      const durationMs = Date.now() - startedAt;
      await this.prisma.aIAnalysis.update({
        where: { id: aiAnalysis.id },
        data: {
          status: 'COMPLETED',
          response: parsed as unknown as Prisma.InputJsonValue,
          durationMs,
          completedAt: new Date(),
        },
      });
      return {
        title,
        content,
        aiAnalysisId: aiAnalysis.id,
        model: result.model,
      };
    } catch (error) {
      await this.prisma.aIAnalysis.update({
        where: { id: aiAnalysis.id },
        data: {
          status: 'FAILED',
          error:
            error instanceof Error ? error.message.slice(0, 1000) : 'Error desconocido',
          durationMs: Date.now() - startedAt,
          completedAt: new Date(),
        },
      });
      throw error;
    }
  }

  private buildBusinessPrompt(
    business: {
      name: string;
      description: string | null;
      website: string | null;
      category: { name: string } | null;
      locations: Array<{ city: string | null; department: string | null; country: string }>;
      opportunities: Array<{ title: string; evidence: string; suggestedService: string }>;
      digitalPresence: Array<{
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
      }>;
      contacts: Array<{ type: string; verificationStatus: string }>;
      sources: Array<{ sourceType: string; provider: string | null }>;
      leadScores: Array<{ score: number; explanation: string }>;
    },
    type: AIAnalysisType,
  ): string {
    const presence = business.digitalPresence[0] ?? null;
    const context = {
      name: business.name,
      description: business.description,
      website: business.website,
      category: business.category?.name ?? null,
      location: business.locations[0] ?? null,
      digitalPresence: presence
        ? {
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
          }
        : null,
      existingOpportunities: business.opportunities,
      contactSummary: {
        total: business.contacts.length,
        types: Array.from(new Set(business.contacts.map((contact) => contact.type))),
        verified: business.contacts.filter(
          (contact) => contact.verificationStatus === 'VERIFIED',
        ).length,
      },
      sources: business.sources.map((source) => ({
        sourceType: source.sourceType,
        provider: source.provider,
      })),
      currentScore: business.leadScores[0] ?? null,
    };
    return `Tipo de análisis solicitado: ${type}.
Analiza el siguiente negocio y devuelve un diagnóstico comercial.
Catálogo de servicios que ofrece nuestra empresa: ${SERVICE_CATALOG.join('; ')}.
Datos del negocio:
${JSON.stringify(context, null, 2)}

Responde SOLO con este JSON:
{
  "summary": "resumen ejecutivo breve",
  "classification": "clasificación comercial breve (por ejemplo alta_oportunidad, oportunidad_media, baja_informacion)",
  "informationSufficiency": "insufficient" | "partial" | "sufficient",
  "opportunities": [
    {
      "title": "string",
      "description": "string",
      "evidence": "evidencia concreta de los datos suministrados",
      "suggestedService": "uno del catálogo de servicios",
      "potentialBenefit": "string",
      "confidence": "LOW" | "MEDIUM" | "HIGH",
      "missingInformation": ["string"]
    }
  ],
  "missingInformation": ["string"]
}`;
  }

  private normalizeAiResponse(
    parsed: Record<string, unknown>,
    model: string,
  ): {
    summary: string;
    classification: string | null;
    informationSufficiency: 'insufficient' | 'partial' | 'sufficient' | null;
    opportunities: AIOpportunityDraft[];
    missingInformation: string[];
  } {
    const summary =
      typeof parsed.summary === 'string' && parsed.summary.trim()
        ? parsed.summary.trim()
        : `Análisis generado con ${model}`;
    const classification =
      typeof parsed.classification === 'string' && parsed.classification.trim()
        ? parsed.classification.trim().slice(0, 120)
        : null;
    const sufficiencyRaw =
      typeof parsed.informationSufficiency === 'string'
        ? parsed.informationSufficiency.trim().toLowerCase()
        : '';
    const informationSufficiency =
      sufficiencyRaw === 'insufficient' ||
      sufficiencyRaw === 'partial' ||
      sufficiencyRaw === 'sufficient'
        ? sufficiencyRaw
        : null;
    const missingInformation = this.toStringList(parsed.missingInformation);
    const opportunitiesRaw = Array.isArray(parsed.opportunities)
      ? parsed.opportunities
      : [];
    const opportunities: AIOpportunityDraft[] = [];
    for (const item of opportunitiesRaw) {
      if (!item || typeof item !== 'object') continue;
      const draft = item as Record<string, unknown>;
      const title = this.toStringValue(draft.title);
      if (!title) continue;
      const description =
        this.toStringValue(draft.description) ||
        'Oportunidad identificada a partir de la información disponible.';
      const evidence = this.toStringValue(draft.evidence);
      if (!evidence) continue;
      const suggestedService =
        this.toStringValue(draft.suggestedService) ||
        SERVICE_CATALOG[0];
      const potentialBenefit =
        this.toStringValue(draft.potentialBenefit) ||
        'Mejorar la capacidad comercial y operativa del negocio.';
      const confidenceRaw = this.toStringValue(draft.confidence).toUpperCase();
      const confidence: ConfidenceLevel = (
        CONFIDENCE_LEVELS as readonly string[]
      ).includes(confidenceRaw)
        ? (confidenceRaw as ConfidenceLevel)
        : 'LOW';
      opportunities.push({
        title: title.slice(0, 200),
        description: description.slice(0, 2000),
        evidence: evidence.slice(0, 1000),
        suggestedService: suggestedService.slice(0, 200),
        potentialBenefit: potentialBenefit.slice(0, 1000),
        confidence,
        missingInformation: this.toStringList(draft.missingInformation),
      });
      if (opportunities.length >= 8) break;
    }
    return {
      summary: summary.slice(0, 4000),
      classification,
      informationSufficiency,
      opportunities,
      missingInformation,
    };
  }

  private toStringValue(value: unknown): string {
    return typeof value === 'string' ? value.trim() : '';
  }

  private toStringList(value: unknown): string[] {
    if (!Array.isArray(value)) return [];
    return value
      .map((item) => (typeof item === 'string' ? item.trim() : ''))
      .filter(Boolean)
      .slice(0, 20);
  }

  private async resolveModel(): Promise<ResolvedModel | null> {
    const config =
      (await this.prisma.modelConfiguration.findFirst({
        where: { isDefault: true, isActive: true },
        orderBy: { updatedAt: 'desc' },
      })) ??
      (await this.prisma.modelConfiguration.findFirst({
        where: { isActive: true },
        orderBy: [{ isDefault: 'desc' }, { updatedAt: 'desc' }],
      }));
    if (config) {
      return {
        configId: config.id,
        baseUrl: config.baseUrl.replace(/\/+$/, ''),
        model: config.model,
        temperature: config.temperature,
        maxTokens: config.maxTokens,
        timeoutMs: config.timeoutMs,
      };
    }
    const timeoutMs = this.config.get<number>('OLLAMA_TIMEOUT_MS', 60000);
    if (!this.defaultModel) {
      return null;
    }
    return {
      configId: null,
      baseUrl: this.defaultBaseUrl,
      model: this.defaultModel,
      temperature: 0.2,
      maxTokens: null,
      timeoutMs,
    };
  }

  private async resolveModelOrThrow(): Promise<ResolvedModel> {
    const resolved = await this.resolveModel();
    if (!resolved) {
      throw new BadRequestException(
        'No hay un modelo de Ollama configurado. Crea una configuración en Configuración > IA o define OLLAMA_MODEL.',
      );
    }
    const tags = await this.ollama.listModels(resolved.baseUrl);
    if (!tags.available) {
      throw new BadRequestException(
        'Ollama no está disponible. Verifica que el servicio local esté iniciado.',
      );
    }
    if (!this.isModelInstalled(resolved.model, tags.installedModels)) {
      throw new BadRequestException(
        `El modelo "${resolved.model}" no está instalado en Ollama. Modelos disponibles: ${
          tags.installedModels.join(', ') || 'ninguno'
        }.`,
      );
    }
    return resolved;
  }

  private isModelInstalled(model: string, installed: string[]): boolean {
    const normalize = (value: string) => {
      const trimmed = value.trim().toLowerCase();
      return trimmed.includes(':') ? trimmed : `${trimmed}:latest`;
    };
    const target = normalize(model);
    return installed.some((item) => normalize(item) === target);
  }

  private mapModelConfig(config: {
    id: string;
    name: string;
    provider: string;
    baseUrl: string;
    model: string;
    temperature: number;
    maxTokens: number | null;
    timeoutMs: number;
    isActive: boolean;
    isDefault: boolean;
    createdAt: Date;
    updatedAt: Date;
  }): ModelConfigurationDto {
    return {
      id: config.id,
      name: config.name,
      provider: config.provider,
      baseUrl: config.baseUrl,
      model: config.model,
      temperature: config.temperature,
      maxTokens: config.maxTokens,
      timeoutMs: config.timeoutMs,
      isActive: config.isActive,
      isDefault: config.isDefault,
      createdAt: config.createdAt.toISOString(),
      updatedAt: config.updatedAt.toISOString(),
    };
  }

  private mapAiAnalysis(analysis: {
    id: string;
    businessId: string | null;
    modelConfigurationId: string | null;
    type: string;
    status: string;
    prompt: string | null;
    response: Prisma.JsonValue | null;
    error: string | null;
    durationMs: number | null;
    createdAt: Date;
    completedAt: Date | null;
  }): AIAnalysisDto {
    return {
      id: analysis.id,
      businessId: analysis.businessId,
      modelConfigurationId: analysis.modelConfigurationId,
      type: analysis.type as AIAnalysisDto['type'],
      status: analysis.status,
      prompt: analysis.prompt,
      response: analysis.response as AIAnalysisDto['response'],
      error: analysis.error,
      durationMs: analysis.durationMs,
      createdAt: analysis.createdAt.toISOString(),
      completedAt: analysis.completedAt?.toISOString() ?? null,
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
    confidence: ConfidenceLevel;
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
}
