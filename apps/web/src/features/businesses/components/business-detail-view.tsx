'use client';

import * as React from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  ArrowLeft,
  Bot,
  Building2,
  ExternalLink,
  FileText,
  Gauge,
  Globe,
  Mail,
  MapPin,
  MessagesSquare,
  Pencil,
  Phone,
  Plus,
  ScanSearch,
  ShieldAlert,
  Sparkles,
  Trash2,
  UsersRound,
} from 'lucide-react';
import {
  AI_ANALYSIS_TYPES,
  COMMUNICATION_CHANNEL_LABELS,
  LEAD_STATUSES,
  LEAD_STATUS_LABELS,
  SOURCE_TYPE_LABELS,
  type AIAnalysisType,
  type LeadStatus,
} from '@smartlead/shared-constants';
import type {
  BusinessDetail,
  DigitalPresenceDto,
  LeadScoreDto,
  OpportunityDto,
} from '@smartlead/shared-types';
import { PageHeader } from '@/components/layout/page-header';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { Field, Select } from '@/components/ui/form';
import {
  ConfidenceBadge,
  LeadStatusBadge,
  ProposalStatusBadge,
  ScoreBadge,
  VerificationBadge,
} from '@/components/ui/indicators';
import {
  Alert,
  EmptyState,
  ErrorState,
  LoadingState,
  ProgressBar,
  Spinner,
} from '@/components/ui/states';
import { Tabs } from '@/components/ui/tabs';
import { useAuth } from '@/features/auth/auth-gate';
import { ContactFormDialog } from '@/features/contacts/components/contact-form-dialog';
import { CommunicationFormDialog } from '@/features/contacts/components/communication-form-dialog';
import { ProposalDialog } from '@/features/proposals/components/proposal-dialog';
import { ProposalGenerateDialog } from '@/features/proposals/components/proposal-generate-dialog';
import { formatDateTime } from '@/lib/format';
import { getErrorMessage } from '@/services/api';
import {
  analyzeBusiness,
  inspectPresence,
  scoreBusiness,
} from '@/services/analysis.service';
import {
  analyzeBusinessWithAi,
  fetchBusinessAiAnalyses,
  fetchAiStatus,
} from '@/services/ai.service';
import {
  deleteBusiness,
  fetchBusiness,
  fetchCategories,
  mergeBusiness,
  removeBusinessLocation,
  removeBusinessSource,
  updateBusinessStatus,
} from '@/services/businesses.service';
import { deleteContact } from '@/services/contacts.service';
import { BusinessFormDialog } from './business-form-dialog';
import { LocationDialog, SourceDialog } from './business-extra-dialogs';

const AI_TYPE_LABELS: Record<AIAnalysisType, string> = {
  CLASSIFICATION: 'Clasificación',
  BUSINESS_DIAGNOSIS: 'Diagnóstico comercial',
  OPPORTUNITY_DETECTION: 'Detección de oportunidades',
  PROPOSAL_DRAFT: 'Borrador de propuesta',
  OTHER: 'Otro',
};

function JsonBlock({ value }: { value: unknown }) {
  if (value === null || value === undefined) return null;
  return (
    <pre className="mt-2 max-h-56 overflow-auto rounded-lg bg-graphite-950/70 p-3 font-mono text-[11px] leading-relaxed text-ink-300">
      {JSON.stringify(value, null, 2)}
    </pre>
  );
}

function TriState({ label, value }: { label: string; value: boolean | null | undefined }) {
  return (
    <div className="flex items-center justify-between gap-3 border-b border-white/[0.05] py-2 last:border-b-0">
      <dt className="text-sm text-ink-400">{label}</dt>
      <dd>
        {value === null || value === undefined ? (
          <Badge variant="neutral">No verificable</Badge>
        ) : value ? (
          <Badge variant="signal">Sí</Badge>
        ) : (
          <Badge variant="warning">No</Badge>
        )}
      </dd>
    </div>
  );
}

function PresenceCard({ presence }: { presence: DigitalPresenceDto }) {
  return (
    <div className="rounded-xl border border-white/[0.06] bg-white/[0.02] p-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="truncate text-sm font-medium text-ink-100">
            {presence.inspectedUrl}
          </p>
          <p className="mt-0.5 text-xs text-ink-500">
            Inspeccionado el {formatDateTime(presence.inspectedAt)}
          </p>
        </div>
        <Badge variant={presence.reachable ? 'signal' : 'danger'}>
          {presence.reachable ? 'Accesible' : 'No accesible'}
        </Badge>
      </div>

      <dl className="mt-3 grid gap-x-6 sm:grid-cols-2">
        <TriState label="HTTPS" value={presence.httpsEnabled} />
        <TriState label="Diseño responsive" value={presence.responsive} />
        <TriState label="Amigable en móvil" value={presence.mobileFriendly} />
        <TriState label="Información de contacto visible" value={presence.hasContactInfo} />
        <TriState label="Formularios" value={presence.hasForms} />
        <TriState label="Catálogo" value={presence.hasCatalog} />
        <TriState label="Menú en línea" value={presence.hasOnlineMenu} />
        <TriState label="Reservas en línea" value={presence.hasReservations} />
        <TriState label="Pedidos en línea" value={presence.hasOnlineOrders} />
      </dl>

      <div className="mt-4 grid gap-4 sm:grid-cols-2">
        <div>
          <p className="text-xs text-ink-500">Rendimiento (heurística)</p>
          {presence.performanceScore === null ? (
            <p className="mt-1 text-sm text-ink-400">No verificable</p>
          ) : (
            <ProgressBar value={presence.performanceScore} className="mt-1.5" />
          )}
        </div>
        <div>
          <p className="text-xs text-ink-500">Accesibilidad (heurística)</p>
          {presence.accessibilityScore === null ? (
            <p className="mt-1 text-sm text-ink-400">No verificable</p>
          ) : (
            <ProgressBar value={presence.accessibilityScore} className="mt-1.5" />
          )}
        </div>
      </div>

      {presence.detectedTechnologies.length > 0 ? (
        <div className="mt-4">
          <p className="text-xs text-ink-500">Tecnologías detectadas</p>
          <ul className="mt-1.5 flex flex-wrap gap-1.5">
            {presence.detectedTechnologies.map((tech) => (
              <li key={tech}>
                <Badge variant="info">{tech}</Badge>
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      {presence.evidence ? (
        <details className="mt-3">
          <summary className="cursor-pointer text-xs text-ink-400 hover:text-ink-200">
            Ver evidencia recolectada
          </summary>
          <JsonBlock value={presence.evidence} />
        </details>
      ) : null}
      <p className="mt-3 text-[11px] leading-relaxed text-ink-500">
        Señales heurísticas obtenidas del HTML público; no es una auditoría completa ni
        una medición de campo (Lighthouse). Lo no verificable se informa como tal.
      </p>
    </div>
  );
}

function OpportunityCard({ opportunity }: { opportunity: OpportunityDto }) {
  return (
    <li className="rounded-xl border border-white/[0.06] bg-white/[0.02] p-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <h4 className="text-sm font-semibold text-ink-100">{opportunity.title}</h4>
        <div className="flex items-center gap-2">
          <ConfidenceBadge level={opportunity.confidence} />
          {opportunity.isActive ? (
            <Badge variant="signal">Activa</Badge>
          ) : (
            <Badge variant="neutral">Inactiva</Badge>
          )}
        </div>
      </div>
      <p className="mt-2 text-sm leading-relaxed text-ink-300">
        {opportunity.description}
      </p>
      <dl className="mt-3 grid gap-2 text-xs sm:grid-cols-2">
        <div>
          <dt className="text-ink-500">Servicio sugerido</dt>
          <dd className="mt-0.5 text-ink-200">{opportunity.suggestedService}</dd>
        </div>
        <div>
          <dt className="text-ink-500">Beneficio potencial</dt>
          <dd className="mt-0.5 text-ink-200">{opportunity.potentialBenefit}</dd>
        </div>
      </dl>
      <div className="mt-3 rounded-lg border border-white/[0.05] bg-graphite-950/40 p-2.5">
        <p className="text-[11px] uppercase tracking-wide text-ink-500">Evidencia</p>
        <p className="mt-1 text-xs leading-relaxed text-ink-300">{opportunity.evidence}</p>
      </div>
      {opportunity.missingInformation.length > 0 ? (
        <p className="mt-2 text-xs text-amber-200/90">
          Información faltante: {opportunity.missingInformation.join(', ')}
        </p>
      ) : null}
    </li>
  );
}

function ScoreCard({ score }: { score: LeadScoreDto }) {
  return (
    <div className="rounded-xl border border-white/[0.06] bg-white/[0.02] p-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-xs text-ink-500">Puntuación actual</p>
          <p className="mt-1 text-3xl font-semibold tabular-nums text-ink-100">
            {score.score}
            <span className="text-base font-normal text-ink-500">/100</span>
          </p>
          <p className="mt-1 text-xs text-ink-500">
            Calculado el {formatDateTime(score.calculatedAt)}
          </p>
        </div>
        <ScoreBadge score={score.score} />
      </div>
      <p className="mt-3 text-sm leading-relaxed text-ink-300">{score.explanation}</p>
      <ul className="mt-4 space-y-3">
        {score.factors.map((factor) => (
          <li key={factor.key}>
            <div className="flex items-center justify-between gap-2 text-xs">
              <span className="font-medium text-ink-200">{factor.label}</span>
              <span className="tabular-nums text-ink-400">
                {factor.points} / {factor.maxPoints}
              </span>
            </div>
            <ProgressBar
              value={factor.maxPoints > 0 ? (factor.points / factor.maxPoints) * 100 : 0}
              className="mt-1.5"
            />
            <p className="mt-1 text-xs leading-relaxed text-ink-400">{factor.reason}</p>
            {factor.evidence && factor.evidence.length > 0 ? (
              <ul className="mt-1 list-inside list-disc text-[11px] leading-relaxed text-ink-500">
                {factor.evidence.map((item, index) => (
                  <li key={index}>{item}</li>
                ))}
              </ul>
            ) : null}
          </li>
        ))}
      </ul>
      <p className="mt-4 text-[11px] leading-relaxed text-ink-500">
        Scoring explicable y determinista: no es una predicción estadística. El modelo
        supervisado no se entrena hasta contar con resultados etiquetados suficientes.
      </p>
    </div>
  );
}

type TabId = 'resumen' | 'analisis' | 'ia' | 'contactos' | 'comunicaciones' | 'propuestas';

interface ConfirmRequest {
  title: string;
  description: string;
  confirmLabel: string;
  action: () => Promise<unknown>;
}

export function BusinessDetailView({ businessId }: { businessId: string }) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { canWrite, isAdmin } = useAuth();
  const [tab, setTab] = React.useState<TabId>('resumen');
  const [editOpen, setEditOpen] = React.useState(false);
  const [sourceOpen, setSourceOpen] = React.useState(false);
  const [locationOpen, setLocationOpen] = React.useState(false);
  const [contactDialog, setContactDialog] = React.useState<{
    open: boolean;
    contact: BusinessDetail['contacts'][number] | null;
  }>({ open: false, contact: null });
  const [communicationOpen, setCommunicationOpen] = React.useState(false);
  const [proposalGenerateOpen, setProposalGenerateOpen] = React.useState(false);
  const [proposalId, setProposalId] = React.useState<string | null>(null);
  const [actionError, setActionError] = React.useState<string | null>(null);
  const [actionNotice, setActionNotice] = React.useState<string | null>(null);
  const [confirm, setConfirm] = React.useState<ConfirmRequest | null>(null);
  const [aiType, setAiType] = React.useState<AIAnalysisType>('BUSINESS_DIAGNOSIS');

  const businessQuery = useQuery({
    queryKey: ['business', businessId],
    queryFn: ({ signal }) => fetchBusiness(businessId, signal),
  });
  const categoriesQuery = useQuery({
    queryKey: ['categories'],
    queryFn: ({ signal }) => fetchCategories(false, signal),
  });
  const aiAnalysesQuery = useQuery({
    queryKey: ['business', businessId, 'ai-analyses'],
    queryFn: ({ signal }) => fetchBusinessAiAnalyses(businessId, signal),
    enabled: tab === 'ia',
  });
  const aiStatusQuery = useQuery({
    queryKey: ['ai', 'status'],
    queryFn: ({ signal }) => fetchAiStatus(signal),
    enabled: tab === 'ia' || tab === 'analisis',
  });

  const confirmMutation = useMutation({
    mutationFn: (action: () => Promise<unknown>) => action(),
    onSuccess: async () => {
      setConfirm(null);
      setActionError(null);
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['business', businessId] }),
        queryClient.invalidateQueries({ queryKey: ['businesses'] }),
        queryClient.invalidateQueries({ queryKey: ['contacts'] }),
        queryClient.invalidateQueries({ queryKey: ['proposals'] }),
        queryClient.invalidateQueries({ queryKey: ['dashboard'] }),
      ]);
    },
    onError: (error) => setActionError(getErrorMessage(error)),
  });

  const statusMutation = useMutation({
    mutationFn: (status: LeadStatus) => updateBusinessStatus(businessId, status),
    onSuccess: async () => {
      setActionError(null);
      await queryClient.invalidateQueries({ queryKey: ['business', businessId] });
      await queryClient.invalidateQueries({ queryKey: ['businesses'] });
      await queryClient.invalidateQueries({ queryKey: ['dashboard'] });
    },
    onError: (error) => setActionError(getErrorMessage(error)),
  });

  const actionMutation = useMutation({
    mutationFn: async (
      kind: 'presence' | 'analyze' | 'score' | 'ai',
    ): Promise<string> => {
      if (kind === 'presence') {
        await inspectPresence(businessId);
        return 'Inspección de presencia digital completada.';
      }
      if (kind === 'analyze') {
        const analysis = await analyzeBusiness(businessId, 'GENERAL');
        return `Análisis completado: ${analysis.opportunities?.length ?? 0} oportunidad(es) activa(s) y scoring actualizado.`;
      }
      if (kind === 'score') {
        await scoreBusiness(businessId);
        return 'Scoring recalculado y guardado.';
      }
      const result = await analyzeBusinessWithAi(businessId, aiType);
      return `Análisis con IA (${result.model}) completado en ${(result.durationMs / 1000).toFixed(1)} s con ${result.opportunities.length} oportunidad(es) sugerida(s).`;
    },
    onSuccess: async (message) => {
      setActionError(null);
      setActionNotice(message);
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['business', businessId] }),
        queryClient.invalidateQueries({ queryKey: ['businesses'] }),
        queryClient.invalidateQueries({ queryKey: ['business', businessId, 'ai-analyses'] }),
        queryClient.invalidateQueries({ queryKey: ['analysis'] }),
        queryClient.invalidateQueries({ queryKey: ['searches'] }),
        queryClient.invalidateQueries({ queryKey: ['dashboard'] }),
      ]);
    },
    onError: (error) => {
      setActionNotice(null);
      setActionError(getErrorMessage(error));
    },
  });

  if (businessQuery.isPending) {
    return <LoadingState label="Cargando ficha del prospecto…" />;
  }
  if (businessQuery.isError) {
    return (
      <div className="space-y-4">
        <Link
          href="/prospectos"
          className="inline-flex items-center gap-1.5 text-sm text-ink-400 hover:text-ink-100"
        >
          <ArrowLeft aria-hidden="true" className="size-4" />
          Volver a prospectos
        </Link>
        <ErrorState
          title="No se pudo cargar el prospecto"
          message={getErrorMessage(businessQuery.error)}
          onRetry={() => void businessQuery.refetch()}
        />
      </div>
    );
  }

  const business = businessQuery.data;
  const currentScore = business.currentScore;
  const latestPresence = business.digitalPresence[0] ?? null;
  const activeOpportunities = business.opportunities.filter((item) => item.isActive);
  const tabs = [
    { id: 'resumen', label: 'Resumen' },
    { id: 'analisis', label: 'Análisis', count: business.analyses.length },
    {
      id: 'ia',
      label: 'IA local',
      count: aiAnalysesQuery.data?.length,
    },
    { id: 'contactos', label: 'Contactos', count: business.contacts.length },
    {
      id: 'comunicaciones',
      label: 'Comunicaciones',
      count: business.communications.length,
    },
    { id: 'propuestas', label: 'Propuestas', count: business.proposals.length },
  ];
  const primaryLocation =
    business.locations.find((location) => location.isPrimary) ?? business.locations[0];

  function requestDeleteBusiness() {
    setConfirm({
      title: 'Eliminar prospecto',
      description: `Se eliminará ${business.name} junto con sus fuentes, análisis, contactos, propuestas y comunicaciones. Esta acción no se puede deshacer.`,
      confirmLabel: 'Eliminar definitivamente',
      action: async () => {
        await deleteBusiness(business.id);
        router.push('/prospectos');
      },
    });
  }

  function requestRemoveSource(sourceId: string) {
    setConfirm({
      title: 'Quitar fuente',
      description:
        'La fuente se eliminará del historial del negocio. Si era la única, el negocio quedará sin trazabilidad de origen.',
      confirmLabel: 'Quitar fuente',
      action: () => removeBusinessSource(business.id, sourceId),
    });
  }

  function requestRemoveLocation(locationId: string) {
    setConfirm({
      title: 'Quitar ubicación',
      description: 'La ubicación se eliminará del negocio.',
      confirmLabel: 'Quitar ubicación',
      action: () => removeBusinessLocation(business.id, locationId),
    });
  }

  function requestMerge(targetId: string, targetName: string) {
    setConfirm({
      title: 'Fusionar negocio duplicado',
      description: `Los datos de ${business.name} se trasladarán a ${targetName} y este registro se eliminará. Revisa la ficha destino después de fusionar.`,
      confirmLabel: 'Fusionar',
      action: async () => {
        await mergeBusiness(business.id, targetId);
        router.push(`/prospectos/${targetId}`);
      },
    });
  }

  function requestDeleteContact(contactId: string, label: string) {
    setConfirm({
      title: 'Eliminar contacto',
      description: `Se eliminará el contacto ${label}. Las comunicaciones asociadas conservarán su historial sin el contacto.`,
      confirmLabel: 'Eliminar contacto',
      action: () => deleteContact(contactId),
    });
  }

  return (
    <div className="space-y-6 sm:space-y-7">
      <div>
        <Link
          href="/prospectos"
          className="mb-3 inline-flex items-center gap-1.5 text-sm text-ink-400 hover:text-ink-100"
        >
          <ArrowLeft aria-hidden="true" className="size-4" />
          Volver a prospectos
        </Link>
        <PageHeader
          title={business.name}
          description={business.description ?? 'Sin descripción registrada.'}
          actions={
            <>
              {business.website ? (
                <Button asChild variant="secondary" size="sm">
                  <a href={business.website} target="_blank" rel="noopener noreferrer">
                    <Globe aria-hidden="true" />
                    Sitio web
                    <ExternalLink aria-hidden="true" className="size-3" />
                  </a>
                </Button>
              ) : null}
              {canWrite ? (
                <Button variant="secondary" size="sm" onClick={() => setEditOpen(true)}>
                  <Pencil aria-hidden="true" />
                  Editar
                </Button>
              ) : null}
              {isAdmin ? (
                <Button variant="danger" size="sm" onClick={requestDeleteBusiness}>
                  <Trash2 aria-hidden="true" />
                  Eliminar
                </Button>
              ) : null}
            </>
          }
        />
      </div>

      {actionError ? <Alert variant="error">{actionError}</Alert> : null}
      {actionNotice ? <Alert variant="success">{actionNotice}</Alert> : null}

      <section
        aria-label="Estado y acciones del prospecto"
        className="rounded-2xl border border-white/[0.07] bg-surface p-4 shadow-panel sm:p-5"
      >
        <div className="flex flex-wrap items-center gap-2.5">
          <LeadStatusBadge status={business.leadStatus} />
          <ScoreBadge score={currentScore?.score} />
          {business.category ? <Badge variant="info">{business.category.name}</Badge> : null}
          {business.domain ? <Badge variant="neutral">{business.domain}</Badge> : null}
          <span className="text-xs text-ink-500">
            Creado el {formatDateTime(business.createdAt)}
          </span>
        </div>

        <div className="mt-4 flex flex-wrap items-end gap-3">
          {canWrite ? (
            <Field label="Cambiar estado comercial" className="w-full sm:w-64">
              <Select
                value={business.leadStatus}
                onChange={(event) =>
                  statusMutation.mutate(event.target.value as LeadStatus)
                }
                disabled={statusMutation.isPending}
              >
                {LEAD_STATUSES.map((status) => (
                  <option key={status} value={status}>
                    {LEAD_STATUS_LABELS[status]}
                  </option>
                ))}
              </Select>
            </Field>
          ) : null}
          {canWrite ? (
            <div className="flex flex-wrap items-center gap-2">
              <Button
                variant="secondary"
                size="sm"
                onClick={() => actionMutation.mutate('presence')}
                disabled={actionMutation.isPending || !business.website}
                title={
                  business.website
                    ? 'Inspecciona el sitio web de forma segura'
                    : 'Agrega un sitio web para inspeccionar'
                }
              >
                {actionMutation.isPending && actionMutation.variables === 'presence' ? (
                  <Spinner />
                ) : (
                  <ScanSearch aria-hidden="true" />
                )}
                Inspeccionar presencia
              </Button>
              <Button
                variant="secondary"
                size="sm"
                onClick={() => actionMutation.mutate('analyze')}
                disabled={actionMutation.isPending}
              >
                {actionMutation.isPending && actionMutation.variables === 'analyze' ? (
                  <Spinner />
                ) : (
                  <Sparkles aria-hidden="true" />
                )}
                Analizar
              </Button>
              <Button
                variant="secondary"
                size="sm"
                onClick={() => actionMutation.mutate('score')}
                disabled={actionMutation.isPending}
              >
                {actionMutation.isPending && actionMutation.variables === 'score' ? (
                  <Spinner />
                ) : (
                  <Gauge aria-hidden="true" />
                )}
                Calcular scoring
              </Button>
              <div className="flex items-center gap-1.5">
                <Select
                  aria-label="Tipo de análisis con IA"
                  value={aiType}
                  onChange={(event) => setAiType(event.target.value as AIAnalysisType)}
                  disabled={actionMutation.isPending}
                  className="h-8 w-auto min-w-[150px] py-1 text-xs"
                >
                  {AI_ANALYSIS_TYPES.filter(
                    (type) => type !== 'PROPOSAL_DRAFT' && type !== 'OTHER',
                  ).map((type) => (
                    <option key={type} value={type}>
                      {AI_TYPE_LABELS[type]}
                    </option>
                  ))}
                </Select>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => actionMutation.mutate('ai')}
                  disabled={actionMutation.isPending}
                >
                  {actionMutation.isPending && actionMutation.variables === 'ai' ? (
                    <Spinner />
                  ) : (
                    <Bot aria-hidden="true" />
                  )}
                  Analizar con IA
                </Button>
              </div>
            </div>
          ) : null}
        </div>
        {business.website && actionMutation.isPending ? (
          <p className="mt-3 text-xs text-ink-500">
            Procesando… la inspección web y las llamadas a Ollama pueden tardar unos
            segundos.
          </p>
        ) : null}
        {activeOpportunities.length > 0 ? (
          <p className="mt-3 text-xs text-ink-400">
            {activeOpportunities.length} oportunidad(es) activa(s) detectada(s). El
            análisis reemplaza oportunidades previas y recalcula el scoring.
          </p>
        ) : null}
      </section>

      <Tabs
        tabs={tabs}
        active={tab}
        onChange={(id) => setTab(id as TabId)}
        ariaLabel="Secciones del prospecto"
      />

      {/* RESUMEN */}
      {tab === 'resumen' ? (
        <div className="grid gap-5 xl:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
          <div className="space-y-5">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Building2 aria-hidden="true" className="size-4 text-signal-400" />
                  Información del negocio
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <dl className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <dt className="text-xs text-ink-500">Categoría</dt>
                    <dd className="mt-0.5 text-sm text-ink-200">
                      {business.category?.name ?? 'Sin categoría'}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-xs text-ink-500">Sitio web</dt>
                    <dd className="mt-0.5 truncate text-sm text-ink-200">
                      {business.website ?? 'No registrado'}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-xs text-ink-500">Ubicación principal</dt>
                    <dd className="mt-0.5 flex items-start gap-1.5 text-sm text-ink-200">
                      <MapPin aria-hidden="true" className="mt-0.5 size-3.5 shrink-0 text-ink-500" />
                      <span>
                        {primaryLocation
                          ? [
                              primaryLocation.addressLine,
                              primaryLocation.city,
                              primaryLocation.department,
                              primaryLocation.country,
                            ]
                              .filter(Boolean)
                              .join(', ') || 'Sin detalle'
                          : 'No registrada'}
                      </span>
                    </dd>
                  </div>
                  <div>
                    <dt className="text-xs text-ink-500">Huella de deduplicación</dt>
                    <dd className="mt-0.5 truncate font-mono text-xs text-ink-400">
                      {business.dedupFingerprint ?? 'No calculada'}
                    </dd>
                  </div>
                </dl>
                {business.internalNotes ? (
                  <div className="rounded-xl border border-white/[0.06] bg-white/[0.02] p-3.5">
                    <p className="text-xs font-medium text-ink-400">Notas internas</p>
                    <p className="mt-1.5 whitespace-pre-line text-sm leading-relaxed text-ink-300">
                      {business.internalNotes}
                    </p>
                  </div>
                ) : null}
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="flex-row items-start justify-between gap-3">
                <div>
                  <CardTitle>Ubicaciones</CardTitle>
                  <CardDescription>Sedes y direcciones registradas.</CardDescription>
                </div>
                {canWrite ? (
                  <Button variant="secondary" size="sm" onClick={() => setLocationOpen(true)}>
                    <Plus aria-hidden="true" />
                    Agregar
                  </Button>
                ) : null}
              </CardHeader>
              <CardContent>
                {business.locations.length === 0 ? (
                  <p className="text-sm text-ink-400">Sin ubicaciones registradas.</p>
                ) : (
                  <ul className="space-y-2.5">
                    {business.locations.map((location) => (
                      <li
                        key={location.id ?? location.label ?? 'loc'}
                        className="flex items-start justify-between gap-3 rounded-xl border border-white/[0.06] bg-white/[0.02] p-3"
                      >
                        <div className="min-w-0">
                          <p className="text-sm font-medium text-ink-100">
                            {location.label ?? 'Ubicación'}
                            {location.isPrimary ? (
                              <Badge variant="signal" className="ml-2">
                                Principal
                              </Badge>
                            ) : null}
                          </p>
                          <p className="mt-1 text-xs text-ink-400">
                            {[
                              location.addressLine,
                              location.city,
                              location.department,
                              location.country,
                            ]
                              .filter(Boolean)
                              .join(', ') || 'Sin detalle'}
                          </p>
                        </div>
                        {canWrite && location.id ? (
                          <Button
                            variant="ghost"
                            size="icon"
                            aria-label="Quitar ubicación"
                            onClick={() => requestRemoveLocation(location.id as string)}
                          >
                            <Trash2 aria-hidden="true" />
                          </Button>
                        ) : null}
                      </li>
                    ))}
                  </ul>
                )}
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="flex-row items-start justify-between gap-3">
                <div>
                  <CardTitle>Fuentes y trazabilidad</CardTitle>
                  <CardDescription>
                    Origen de cada dato y condiciones de uso registradas.
                  </CardDescription>
                </div>
                {canWrite ? (
                  <Button variant="secondary" size="sm" onClick={() => setSourceOpen(true)}>
                    <Plus aria-hidden="true" />
                    Agregar
                  </Button>
                ) : null}
              </CardHeader>
              <CardContent>
                {business.sources.length === 0 ? (
                  <p className="text-sm text-ink-400">Sin fuentes registradas.</p>
                ) : (
                  <ul className="space-y-2.5">
                    {business.sources.map((source) => (
                      <li
                        key={source.id}
                        className="rounded-xl border border-white/[0.06] bg-white/[0.02] p-3"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="flex flex-wrap items-center gap-2">
                            <Badge variant="neutral">
                              {SOURCE_TYPE_LABELS[source.sourceType] ?? source.sourceType}
                            </Badge>
                            {source.provider ? (
                              <span className="text-sm text-ink-200">{source.provider}</span>
                            ) : null}
                          </div>
                          {canWrite ? (
                            <Button
                              variant="ghost"
                              size="icon"
                              aria-label="Quitar fuente"
                              onClick={() => requestRemoveSource(source.id)}
                            >
                              <Trash2 aria-hidden="true" />
                            </Button>
                          ) : null}
                        </div>
                        {source.sourceUrl ? (
                          <a
                            href={source.sourceUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="mt-1.5 inline-flex max-w-full items-center gap-1 truncate text-xs text-sky-300 hover:underline"
                          >
                            <span className="truncate">{source.sourceUrl}</span>
                            <ExternalLink aria-hidden="true" className="size-3 shrink-0" />
                          </a>
                        ) : null}
                        {source.notes ? (
                          <p className="mt-1.5 text-xs leading-relaxed text-ink-400">
                            {source.notes}
                          </p>
                        ) : null}
                        <p className="mt-1.5 text-[11px] text-ink-500">
                          Recolectada el {formatDateTime(source.collectedAt)}
                        </p>
                      </li>
                    ))}
                  </ul>
                )}
              </CardContent>
            </Card>
          </div>

          <div className="space-y-5">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Gauge aria-hidden="true" className="size-4 text-signal-400" />
                  Scoring comercial
                </CardTitle>
              </CardHeader>
              <CardContent>
                {currentScore ? (
                  <ScoreCard score={currentScore} />
                ) : (
                  <div className="space-y-3">
                    <p className="text-sm leading-relaxed text-ink-400">
                      Este prospecto aún no tiene scoring. Ejecuta el análisis o calcula
                      el scoring para obtener una priorización explicable.
                    </p>
                    {canWrite ? (
                      <Button
                        size="sm"
                        onClick={() => actionMutation.mutate('score')}
                        disabled={actionMutation.isPending}
                      >
                        Calcular scoring
                      </Button>
                    ) : null}
                  </div>
                )}
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <ShieldAlert aria-hidden="true" className="size-4 text-amber-300" />
                  Posibles duplicados
                </CardTitle>
                <CardDescription>
                  Coincidencias detectadas por nombre, dominio, teléfono o correo.
                </CardDescription>
              </CardHeader>
              <CardContent>
                {business.possibleDuplicates.length === 0 ? (
                  <p className="text-sm text-ink-400">No se detectaron duplicados.</p>
                ) : (
                  <ul className="space-y-2.5">
                    {business.possibleDuplicates.map((duplicate) => (
                      <li
                        key={duplicate.id}
                        className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-white/[0.06] bg-white/[0.02] p-3"
                      >
                        <div className="min-w-0">
                          <Link
                            href={`/prospectos/${duplicate.id}`}
                            className="text-sm font-medium text-ink-100 hover:text-signal-400"
                          >
                            {duplicate.name}
                          </Link>
                          <p className="mt-0.5 text-xs text-ink-500">
                            {LEAD_STATUS_LABELS[duplicate.leadStatus]} · confianza{' '}
                            {duplicate.dedupConfidence ?? '—'}
                          </p>
                        </div>
                        {canWrite ? (
                          <Button
                            variant="secondary"
                            size="sm"
                            onClick={() => requestMerge(duplicate.id, duplicate.name)}
                          >
                            Fusionar en este
                          </Button>
                        ) : null}
                      </li>
                    ))}
                  </ul>
                )}
                {business.possibleDuplicates.length > 0 ? (
                  <p className="mt-3 text-[11px] leading-relaxed text-ink-500">
                    «Fusionar en este» traslada los datos del duplicado a esta ficha y
                    elimina el registro duplicado.
                  </p>
                ) : null}
              </CardContent>
            </Card>
          </div>
        </div>
      ) : null}

      {/* ANALISIS */}
      {tab === 'analisis' ? (
        <div className="space-y-5">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <ScanSearch aria-hidden="true" className="size-4 text-signal-400" />
                Presencia digital
              </CardTitle>
              <CardDescription>
                Última inspección segura del sitio web. Las señales son heurísticas y se
                etiquetan como no verificables cuando no se pueden comprobar.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              {latestPresence ? (
                <>
                  <PresenceCard presence={latestPresence} />
                  {business.digitalPresence.length > 1 ? (
                    <details>
                      <summary className="cursor-pointer text-xs text-ink-400 hover:text-ink-200">
                        Inspecciones anteriores ({business.digitalPresence.length - 1})
                      </summary>
                      <div className="mt-2 space-y-2">
                        {business.digitalPresence.slice(1).map((presence) => (
                          <PresenceCard key={presence.id} presence={presence} />
                        ))}
                      </div>
                    </details>
                  ) : null}
                </>
              ) : business.website ? (
                <div className="space-y-3">
                  <p className="text-sm text-ink-400">
                    El sitio web {business.website} todavía no ha sido inspeccionado.
                  </p>
                  {canWrite ? (
                    <Button
                      size="sm"
                      onClick={() => actionMutation.mutate('presence')}
                      disabled={actionMutation.isPending}
                    >
                      Inspeccionar presencia
                    </Button>
                  ) : null}
                </div>
              ) : (
                <p className="text-sm text-ink-400">
                  El negocio no tiene sitio web registrado. Agrégalo en la pestaña Resumen
                  para inspeccionar su presencia digital.
                </p>
              )}
            </CardContent>
          </Card>

          <div className="grid gap-5 xl:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Sparkles aria-hidden="true" className="size-4 text-signal-400" />
                  Oportunidades activas
                </CardTitle>
                <CardDescription>
                  Cada oportunidad incluye evidencia, servicio sugerido y confianza.
                </CardDescription>
              </CardHeader>
              <CardContent>
                {activeOpportunities.length === 0 ? (
                  <EmptyState
                    title="Sin oportunidades activas"
                    description="Ejecuta el análisis para generar oportunidades basadas en la evidencia disponible."
                  />
                ) : (
                  <ul className="space-y-3">
                    {activeOpportunities.map((opportunity) => (
                      <OpportunityCard key={opportunity.id} opportunity={opportunity} />
                    ))}
                  </ul>
                )}
                {business.opportunities.some((item) => !item.isActive) ? (
                  <details className="mt-4">
                    <summary className="cursor-pointer text-xs text-ink-400 hover:text-ink-200">
                      Oportunidades anteriores (
                      {business.opportunities.filter((item) => !item.isActive).length})
                    </summary>
                    <ul className="mt-2 space-y-3">
                      {business.opportunities
                        .filter((item) => !item.isActive)
                        .map((opportunity) => (
                          <OpportunityCard
                            key={opportunity.id}
                            opportunity={opportunity}
                          />
                        ))}
                    </ul>
                  </details>
                ) : null}
              </CardContent>
            </Card>

            <div className="space-y-5">
              <Card>
                <CardHeader>
                  <CardTitle>Scoring</CardTitle>
                </CardHeader>
                <CardContent>
                  {currentScore ? (
                    <ScoreCard score={currentScore} />
                  ) : (
                    <p className="text-sm text-ink-400">Sin scoring calculado.</p>
                  )}
                  {business.leadScores.length > 1 ? (
                    <details className="mt-4">
                      <summary className="cursor-pointer text-xs text-ink-400 hover:text-ink-200">
                        Historial de scoring ({business.leadScores.length})
                      </summary>
                      <ul className="mt-2 space-y-1.5 text-xs text-ink-400">
                        {business.leadScores.map((score) => (
                          <li key={score.id} className="flex justify-between gap-2">
                            <span className="tabular-nums text-ink-200">
                              {score.score}/100
                            </span>
                            <span>{formatDateTime(score.calculatedAt)}</span>
                          </li>
                        ))}
                      </ul>
                    </details>
                  ) : null}
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle>Historial de análisis</CardTitle>
                </CardHeader>
                <CardContent>
                  {business.analyses.length === 0 ? (
                    <p className="text-sm text-ink-400">Sin análisis ejecutados.</p>
                  ) : (
                    <ul className="space-y-2.5">
                      {business.analyses.map((analysis) => (
                        <li
                          key={analysis.id}
                          className="rounded-xl border border-white/[0.06] bg-white/[0.02] p-3"
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <span className="text-sm font-medium text-ink-100">
                              {analysis.analysisType}
                            </span>
                            <Badge
                              variant={
                                analysis.status === 'COMPLETED'
                                  ? 'signal'
                                  : analysis.status === 'FAILED'
                                    ? 'danger'
                                    : 'warning'
                              }
                            >
                              {analysis.status}
                            </Badge>
                          </div>
                          <p className="mt-1 text-xs text-ink-500">
                            {formatDateTime(analysis.createdAt)}
                            {analysis.completedAt
                              ? ` · completado ${formatDateTime(analysis.completedAt)}`
                              : ''}
                          </p>
                          {analysis.error ? (
                            <p className="mt-1.5 text-xs text-red-300">{analysis.error}</p>
                          ) : null}
                          {analysis.opportunities && analysis.opportunities.length > 0 ? (
                            <p className="mt-1.5 text-xs text-ink-400">
                              {analysis.opportunities.length} oportunidad(es) asociada(s)
                            </p>
                          ) : null}
                        </li>
                      ))}
                    </ul>
                  )}
                </CardContent>
              </Card>
            </div>
          </div>
        </div>
      ) : null}

      {/* IA */}
      {tab === 'ia' ? (
        <div className="space-y-5">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Bot aria-hidden="true" className="size-4 text-signal-400" />
                Ollama local
              </CardTitle>
              <CardDescription>
                Diagnóstico asistido por un modelo local. La salida se valida como JSON y
                no reemplaza la evidencia ni el juicio humano.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              {aiStatusQuery.isPending ? (
                <p className="text-sm text-ink-400">Consultando estado de Ollama…</p>
              ) : aiStatusQuery.isError ? (
                <Alert variant="warning">
                  {getErrorMessage(aiStatusQuery.error)}
                </Alert>
              ) : (
                <div className="flex flex-wrap items-center gap-2 text-sm">
                  <Badge variant={aiStatusQuery.data.available ? 'signal' : 'danger'}>
                    {aiStatusQuery.data.available ? 'Disponible' : 'No disponible'}
                  </Badge>
                  <span className="text-ink-300">
                    Modelo configurado: {aiStatusQuery.data.configuredModel}
                  </span>
                  {aiStatusQuery.data.activeConfig ? (
                    <span className="text-xs text-ink-500">
                      ({aiStatusQuery.data.activeConfig.model} en{' '}
                      {aiStatusQuery.data.activeConfig.baseUrl})
                    </span>
                  ) : null}
                </div>
              )}
              {aiStatusQuery.data && !aiStatusQuery.data.available ? (
                <Alert variant="warning">{aiStatusQuery.data.detail}</Alert>
              ) : null}
              {canWrite ? (
                <div className="flex flex-wrap items-end gap-2 pt-1">
                  <Field label="Tipo de análisis" className="w-56">
                    <Select
                      value={aiType}
                      onChange={(event) => setAiType(event.target.value as AIAnalysisType)}
                    >
                      {AI_ANALYSIS_TYPES.filter(
                        (type) => type !== 'PROPOSAL_DRAFT' && type !== 'OTHER',
                      ).map((type) => (
                        <option key={type} value={type}>
                          {AI_TYPE_LABELS[type]}
                        </option>
                      ))}
                    </Select>
                  </Field>
                  <Button
                    onClick={() => actionMutation.mutate('ai')}
                    disabled={actionMutation.isPending}
                  >
                    {actionMutation.isPending && actionMutation.variables === 'ai' ? (
                      <Spinner />
                    ) : (
                      <Sparkles aria-hidden="true" />
                    )}
                    Ejecutar análisis con IA
                  </Button>
                </div>
              ) : null}
            </CardContent>
          </Card>

          {aiAnalysesQuery.isPending ? (
            <LoadingState label="Cargando análisis de IA…" />
          ) : aiAnalysesQuery.isError ? (
            <ErrorState
              message={getErrorMessage(aiAnalysesQuery.error)}
              onRetry={() => void aiAnalysesQuery.refetch()}
            />
          ) : aiAnalysesQuery.data.length === 0 ? (
            <EmptyState
              icon={Bot}
              title="Sin análisis con IA"
              description="Ejecuta un diagnóstico con Ollama para obtener un resumen comercial y oportunidades sugeridas a partir de la evidencia recolectada."
            />
          ) : (
            <ul className="space-y-3">
              {aiAnalysesQuery.data.map((analysis) => (
                <li
                  key={analysis.id}
                  className="rounded-2xl border border-white/[0.07] bg-surface p-4 shadow-panel sm:p-5"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge variant="info">{AI_TYPE_LABELS[analysis.type] ?? analysis.type}</Badge>
                      <Badge
                        variant={
                          analysis.status === 'COMPLETED'
                            ? 'signal'
                            : analysis.status === 'FAILED'
                              ? 'danger'
                              : 'warning'
                        }
                      >
                        {analysis.status}
                      </Badge>
                      {analysis.durationMs !== null ? (
                        <span className="text-xs text-ink-500">
                          {(analysis.durationMs / 1000).toFixed(1)} s
                        </span>
                      ) : null}
                    </div>
                    <span className="text-xs text-ink-500">
                      {formatDateTime(analysis.createdAt)}
                    </span>
                  </div>
                  {analysis.error ? (
                    <Alert variant="error" className="mt-3">
                      {analysis.error}
                    </Alert>
                  ) : null}
                  {analysis.response ? (
                    <>
                      {typeof analysis.response === 'object' &&
                      analysis.response !== null &&
                      !Array.isArray(analysis.response) &&
                      'summary' in analysis.response &&
                      typeof (analysis.response as { summary?: unknown }).summary ===
                        'string' ? (
                        <p className="mt-3 whitespace-pre-line text-sm leading-relaxed text-ink-300">
                          {(analysis.response as { summary: string }).summary}
                        </p>
                      ) : null}
                      <details className="mt-3">
                        <summary className="cursor-pointer text-xs text-ink-400 hover:text-ink-200">
                          Ver respuesta estructurada
                        </summary>
                        <JsonBlock value={analysis.response} />
                      </details>
                    </>
                  ) : analysis.status === 'PENDING' || analysis.status === 'RUNNING' ? (
                    <p className="mt-3 text-sm text-ink-400">Análisis en curso…</p>
                  ) : null}
                </li>
              ))}
            </ul>
          )}
        </div>
      ) : null}

      {/* CONTACTOS */}
      {tab === 'contactos' ? (
        <Card>
          <CardHeader className="flex-row items-start justify-between gap-3">
            <div>
              <CardTitle className="flex items-center gap-2">
                <UsersRound aria-hidden="true" className="size-4 text-signal-400" />
                Contactos del negocio
              </CardTitle>
              <CardDescription>
                Datos de contacto con verificación y exclusión. Un contacto excluido no
                puede recibir comunicaciones salientes.
              </CardDescription>
            </div>
            {canWrite ? (
              <Button
                size="sm"
                onClick={() => setContactDialog({ open: true, contact: null })}
              >
                <Plus aria-hidden="true" />
                Nuevo contacto
              </Button>
            ) : null}
          </CardHeader>
          <CardContent>
            {business.contacts.length === 0 ? (
              <EmptyState
                icon={UsersRound}
                title="Sin contactos registrados"
                description="Agrega un contacto con correo o teléfono para poder registrar comunicaciones y propuestas dirigidas."
              />
            ) : (
              <ul className="space-y-3">
                {business.contacts.map((contact) => (
                  <li
                    key={contact.id}
                    className="rounded-xl border border-white/[0.06] bg-white/[0.02] p-4"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="flex flex-wrap items-center gap-2 text-sm font-medium text-ink-100">
                          {contact.name ?? 'Contacto sin nombre'}
                          {contact.isPrimary ? (
                            <Badge variant="signal">Principal</Badge>
                          ) : null}
                          <VerificationBadge status={contact.verificationStatus} />
                          {contact.suppressed ? (
                            <Badge variant="danger">Excluido</Badge>
                          ) : null}
                        </p>
                        <p className="mt-1.5 flex flex-wrap gap-x-4 gap-y-1 text-xs text-ink-300">
                          {contact.email ? (
                            <a
                              href={`mailto:${contact.email}`}
                              className="inline-flex items-center gap-1 hover:text-signal-400"
                            >
                              <Mail aria-hidden="true" className="size-3.5" />
                              {contact.email}
                            </a>
                          ) : null}
                          {contact.phone ? (
                            <a
                              href={`tel:${contact.phone}`}
                              className="inline-flex items-center gap-1 hover:text-signal-400"
                            >
                              <Phone aria-hidden="true" className="size-3.5" />
                              {contact.phone}
                            </a>
                          ) : null}
                          {contact.role ? <span>{contact.role}</span> : null}
                        </p>
                        {contact.notes ? (
                          <p className="mt-1.5 text-xs leading-relaxed text-ink-400">
                            {contact.notes}
                          </p>
                        ) : null}
                      </div>
                      {canWrite ? (
                        <div className="flex shrink-0 gap-1">
                          <Button
                            variant="ghost"
                            size="icon"
                            aria-label="Editar contacto"
                            onClick={() => setContactDialog({ open: true, contact })}
                          >
                            <Pencil aria-hidden="true" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon"
                            aria-label="Eliminar contacto"
                            onClick={() =>
                              requestDeleteContact(
                                contact.id,
                                contact.name ?? contact.email ?? 'seleccionado',
                              )
                            }
                          >
                            <Trash2 aria-hidden="true" />
                          </Button>
                        </div>
                      ) : null}
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
      ) : null}

      {/* COMUNICACIONES */}
      {tab === 'comunicaciones' ? (
        <Card>
          <CardHeader className="flex-row items-start justify-between gap-3">
            <div>
              <CardTitle className="flex items-center gap-2">
                <MessagesSquare aria-hidden="true" className="size-4 text-signal-400" />
                Historial de comunicaciones
              </CardTitle>
              <CardDescription>
                Cada registro conserva su historial de cambios. Al registrar una
                comunicación saliente se valida la lista de exclusión.
              </CardDescription>
            </div>
            {canWrite ? (
              <Button size="sm" onClick={() => setCommunicationOpen(true)}>
                <Plus aria-hidden="true" />
                Registrar comunicación
              </Button>
            ) : null}
          </CardHeader>
          <CardContent>
            {business.communications.length === 0 ? (
              <EmptyState
                icon={MessagesSquare}
                title="Sin comunicaciones registradas"
                description="Registra llamadas, correos, mensajes o reuniones para construir el historial comercial del prospecto."
              />
            ) : (
              <ul className="space-y-3">
                {business.communications.map((communication) => (
                  <li
                    key={communication.id}
                    className="rounded-xl border border-white/[0.06] bg-white/[0.02] p-4"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <Badge
                          variant={
                            communication.direction === 'INBOUND' ? 'signal' : 'info'
                          }
                        >
                          {communication.direction === 'INBOUND' ? 'Entrante' : 'Saliente'}
                        </Badge>
                        <Badge variant="neutral">
                          {COMMUNICATION_CHANNEL_LABELS[communication.channel] ??
                            communication.channel}
                        </Badge>
                        {communication.contact ? (
                          <span className="text-xs text-ink-400">
                            {communication.contact.name ??
                              communication.contact.email ??
                              communication.contact.phone}
                          </span>
                        ) : null}
                      </div>
                      <span className="text-xs text-ink-500">
                        {formatDateTime(communication.occurredAt)}
                      </span>
                    </div>
                    {communication.subject ? (
                      <p className="mt-2 text-sm font-medium text-ink-100">
                        {communication.subject}
                      </p>
                    ) : null}
                    {communication.content ? (
                      <p className="mt-1 whitespace-pre-line text-sm leading-relaxed text-ink-300">
                        {communication.content}
                      </p>
                    ) : null}
                    {communication.outcome ? (
                      <p className="mt-2 text-xs text-ink-300">
                        Resultado: {communication.outcome}
                      </p>
                    ) : null}
                    {communication.notes ? (
                      <p className="mt-1 text-xs text-ink-500">{communication.notes}</p>
                    ) : null}
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
      ) : null}

      {/* PROPUESTAS */}
      {tab === 'propuestas' ? (
        <Card>
          <CardHeader className="flex-row items-start justify-between gap-3">
            <div>
              <CardTitle className="flex items-center gap-2">
                <FileText aria-hidden="true" className="size-4 text-signal-400" />
                Propuestas comerciales
              </CardTitle>
              <CardDescription>
                Borradores personalizados con oportunidades y evidencia del análisis.
              </CardDescription>
            </div>
            {canWrite ? (
              <Button size="sm" onClick={() => setProposalGenerateOpen(true)}>
                <Sparkles aria-hidden="true" />
                Generar propuesta
              </Button>
            ) : null}
          </CardHeader>
          <CardContent>
            {business.proposals.length === 0 ? (
              <EmptyState
                icon={FileText}
                title="Sin propuestas"
                description="Genera un borrador con IA local o plantilla determinista y edítalo antes de enviarlo."
              />
            ) : (
              <ul className="space-y-2.5">
                {business.proposals.map((proposal) => (
                  <li key={proposal.id}>
                    <button
                      type="button"
                      onClick={() => setProposalId(proposal.id)}
                      className="w-full rounded-xl border border-white/[0.06] bg-white/[0.02] p-4 text-left transition-colors hover:border-signal-500/25 hover:bg-white/[0.04]"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="text-sm font-medium text-ink-100">
                          {proposal.title}
                        </span>
                        <ProposalStatusBadge status={proposal.status} />
                      </div>
                      <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-ink-400">
                        {proposal.content}
                      </p>
                      <p className="mt-1.5 text-[11px] text-ink-500">
                        Actualizada el {formatDateTime(proposal.updatedAt)}
                        {proposal.aiAnalysisId ? ' · borrador con IA' : ''}
                      </p>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
      ) : null}

      <BusinessFormDialog
        open={editOpen}
        onOpenChange={setEditOpen}
        business={business}
        categories={categoriesQuery.data ?? []}
      />
      <SourceDialog open={sourceOpen} onOpenChange={setSourceOpen} businessId={business.id} />
      <LocationDialog
        open={locationOpen}
        onOpenChange={setLocationOpen}
        businessId={business.id}
      />
      <ContactFormDialog
        open={contactDialog.open}
        onOpenChange={(open) => setContactDialog({ open, contact: open ? contactDialog.contact : null })}
        contact={contactDialog.contact}
        fixedBusinessId={business.id}
        fixedBusinessName={business.name}
      />
      <CommunicationFormDialog
        open={communicationOpen}
        onOpenChange={setCommunicationOpen}
        communication={null}
        fixedBusinessId={business.id}
        fixedBusinessName={business.name}
      />
      <ProposalGenerateDialog
        open={proposalGenerateOpen}
        onOpenChange={setProposalGenerateOpen}
        fixedBusinessId={business.id}
        fixedBusinessName={business.name}
        onGenerated={(proposal) => setProposalId(proposal.id)}
      />
      <ProposalDialog
        proposalId={proposalId}
        onClose={() => setProposalId(null)}
      />

      <ConfirmDialog
        open={Boolean(confirm)}
        onOpenChange={(open) => {
          if (!open) {
            setConfirm(null);
            setActionError(null);
          }
        }}
        title={confirm?.title ?? ''}
        description={confirm?.description ?? ''}
        confirmLabel={confirm?.confirmLabel}
        isPending={confirmMutation.isPending}
        error={confirm ? actionError : null}
        onConfirm={() => {
          if (confirm) confirmMutation.mutate(confirm.action);
        }}
      />
    </div>
  );
}
