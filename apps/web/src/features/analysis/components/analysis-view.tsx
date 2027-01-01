'use client';

import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import {
  Activity,
  BrainCircuit,
  CheckCircle2,
  Lightbulb,
  RefreshCw,
  Target,
} from 'lucide-react';
import { PageHeader } from '@/components/layout/page-header';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { ConfidenceBadge } from '@/components/ui/indicators';
import {
  EmptyState,
  ErrorState,
  LoadingState,
  ProgressBar,
} from '@/components/ui/states';
import { formatDateTime, formatNumber } from '@/lib/format';
import { getErrorMessage } from '@/services/api';
import {
  fetchAnalysisOverview,
  fetchMlReadiness,
} from '@/services/analysis.service';
import { fetchAiStatus } from '@/services/ai.service';

function BreakdownList({
  items,
}: {
  items: Array<{ label: string; value: string | number }>;
}) {
  return (
    <dl className="grid grid-cols-2 gap-x-4 gap-y-3">
      {items.map((item) => (
        <div key={item.label}>
          <dt className="text-[11px] uppercase tracking-wide text-ink-500">
            {item.label}
          </dt>
          <dd className="mt-0.5 text-lg font-semibold tabular-nums text-ink-100">
            {item.value}
          </dd>
        </div>
      ))}
    </dl>
  );
}

export function AnalysisView() {
  const overviewQuery = useQuery({
    queryKey: ['analysis', 'overview'],
    queryFn: ({ signal }) => fetchAnalysisOverview(signal),
  });
  const mlQuery = useQuery({
    queryKey: ['scoring', 'ml-readiness'],
    queryFn: ({ signal }) => fetchMlReadiness(signal),
  });
  const aiStatusQuery = useQuery({
    queryKey: ['ai', 'status'],
    queryFn: ({ signal }) => fetchAiStatus(signal),
  });

  return (
    <div className="space-y-6 sm:space-y-7">
      <PageHeader
        title="Análisis"
        description="Inspección de presencia digital, oportunidades basadas en evidencia y scoring explicable. Todo el procesamiento de IA se ejecuta en tu entorno local con Ollama."
        actions={
          <Button
            variant="secondary"
            onClick={() => {
              void overviewQuery.refetch();
              void mlQuery.refetch();
              void aiStatusQuery.refetch();
            }}
            disabled={overviewQuery.isFetching || mlQuery.isFetching}
          >
            <RefreshCw
              aria-hidden="true"
              className={
                overviewQuery.isFetching || mlQuery.isFetching ? 'animate-spin' : undefined
              }
            />
            Actualizar
          </Button>
        }
      />

      {aiStatusQuery.data ? (
        <div className="flex flex-wrap items-center gap-2 rounded-xl border border-white/[0.06] bg-white/[0.02] px-4 py-3 text-sm">
          <BrainCircuit aria-hidden="true" className="size-4 text-signal-400" />
          <span className="font-medium text-ink-200">Ollama local</span>
          <Badge variant={aiStatusQuery.data.available ? 'signal' : 'danger'}>
            {aiStatusQuery.data.available ? 'Disponible' : 'No disponible'}
          </Badge>
          <span className="text-xs text-ink-400">
            Modelo configurado: {aiStatusQuery.data.configuredModel}
            {aiStatusQuery.data.detail ? ` · ${aiStatusQuery.data.detail}` : ''}
          </span>
          <Link
            href="/configuracion"
            className="ml-auto text-xs text-signal-400 hover:underline"
          >
            Configurar modelos
          </Link>
        </div>
      ) : null}

      {overviewQuery.isPending ? (
        <LoadingState label="Cargando resumen de análisis…" />
      ) : overviewQuery.isError ? (
        <ErrorState
          message={getErrorMessage(overviewQuery.error)}
          onRetry={() => void overviewQuery.refetch()}
        />
      ) : (
        <>
          <section aria-label="Indicadores de análisis" className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <Card>
              <CardContent className="p-4 sm:p-5">
                <div className="flex items-center gap-2 text-xs uppercase tracking-wide text-ink-500">
                  <Activity aria-hidden="true" className="size-3.5" />
                  Análisis totales
                </div>
                <p className="mt-2 text-2xl font-semibold tabular-nums text-ink-100">
                  {formatNumber(overviewQuery.data.counts.totalAnalyses)}
                </p>
                <p className="mt-1 text-xs text-ink-500">
                  {formatNumber(overviewQuery.data.counts.completedAnalyses)} completados
                </p>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="p-4 sm:p-5">
                <div className="flex items-center gap-2 text-xs uppercase tracking-wide text-ink-500">
                  <Lightbulb aria-hidden="true" className="size-3.5" />
                  Oportunidades activas
                </div>
                <p className="mt-2 text-2xl font-semibold tabular-nums text-ink-100">
                  {formatNumber(overviewQuery.data.counts.activeOpportunities)}
                </p>
                <p className="mt-1 text-xs text-ink-500">Con evidencia registrada</p>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="p-4 sm:p-5">
                <div className="flex items-center gap-2 text-xs uppercase tracking-wide text-ink-500">
                  <Target aria-hidden="true" className="size-3.5" />
                  Alta confianza
                </div>
                <p className="mt-2 text-2xl font-semibold tabular-nums text-ink-100">
                  {formatNumber(overviewQuery.data.counts.highConfidenceOpportunities)}
                </p>
                <p className="mt-1 text-xs text-ink-500">Oportunidades activas</p>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="p-4 sm:p-5">
                <div className="flex items-center gap-2 text-xs uppercase tracking-wide text-ink-500">
                  <CheckCircle2 aria-hidden="true" className="size-3.5" />
                  Tasa de finalización
                </div>
                <p className="mt-2 text-2xl font-semibold tabular-nums text-ink-100">
                  {overviewQuery.data.counts.totalAnalyses > 0
                    ? `${Math.round(
                        (overviewQuery.data.counts.completedAnalyses /
                          overviewQuery.data.counts.totalAnalyses) *
                          100,
                      )}%`
                    : '—'}
                </p>
                <p className="mt-1 text-xs text-ink-500">Análisis completados</p>
              </CardContent>
            </Card>
          </section>

          <div className="grid gap-5 xl:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)]">
            <Card>
              <CardHeader>
                <CardTitle>Oportunidades recientes</CardTitle>
                <CardDescription>
                  Detectadas a partir de señales verificables del negocio.
                </CardDescription>
              </CardHeader>
              <CardContent>
                {overviewQuery.data.recentOpportunities.length === 0 ? (
                  <EmptyState
                    icon={Lightbulb}
                    title="Sin oportunidades todavía"
                    description="Abre un prospecto y ejecuta el análisis para generar oportunidades con evidencia."
                  />
                ) : (
                  <ul className="space-y-3">
                    {overviewQuery.data.recentOpportunities.map((opportunity) => (
                      <li
                        key={opportunity.id}
                        className="rounded-xl border border-white/[0.06] bg-white/[0.02] p-4"
                      >
                        <div className="flex flex-wrap items-start justify-between gap-2">
                          <div className="min-w-0">
                            <h3 className="text-sm font-semibold text-ink-100">
                              {opportunity.title}
                            </h3>
                            {opportunity.business ? (
                              <Link
                                href={`/prospectos/${opportunity.business.id}`}
                                className="mt-0.5 inline-block text-xs text-signal-400 hover:underline"
                              >
                                {opportunity.business.name}
                              </Link>
                            ) : null}
                          </div>
                          <ConfidenceBadge level={opportunity.confidence} />
                        </div>
                        <p className="mt-2 text-sm leading-relaxed text-ink-300">
                          {opportunity.description}
                        </p>
                        <p className="mt-2 rounded-lg border border-white/[0.05] bg-graphite-950/40 px-2.5 py-2 text-xs leading-relaxed text-ink-400">
                          <span className="font-medium text-ink-300">Evidencia: </span>
                          {opportunity.evidence}
                        </p>
                        <p className="mt-2 text-xs text-ink-500">
                          Servicio sugerido: {opportunity.suggestedService}
                        </p>
                      </li>
                    ))}
                  </ul>
                )}
              </CardContent>
            </Card>

            <div className="space-y-5">
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <BrainCircuit aria-hidden="true" className="size-4 text-signal-400" />
                    Preparación para modelo supervisado
                  </CardTitle>
                  <CardDescription>
                    El scoring actual es determinista. Un modelo de ML solo se entrenará
                    cuando existan resultados comerciales etiquetados suficientes.
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  {mlQuery.isPending ? (
                    <p className="text-sm text-ink-400">Evaluando datos disponibles…</p>
                  ) : mlQuery.isError ? (
                    <ErrorState
                      message={getErrorMessage(mlQuery.error)}
                      onRetry={() => void mlQuery.refetch()}
                    />
                  ) : (
                    <>
                      <div className="flex flex-wrap items-center gap-2">
                        <Badge variant={mlQuery.data.ready ? 'signal' : 'warning'}>
                          {mlQuery.data.ready
                            ? 'Datos suficientes'
                            : 'Datos insuficientes'}
                        </Badge>
                        <span className="text-xs text-ink-500">
                          Mínimo requerido: {mlQuery.data.minimumSamples} resultados
                        </span>
                      </div>
                      <ProgressBar
                        value={
                          mlQuery.data.minimumSamples > 0
                            ? (mlQuery.data.labeledOutcomes /
                                mlQuery.data.minimumSamples) *
                              100
                            : 0
                        }
                        label={`Resultados etiquetados: ${mlQuery.data.labeledOutcomes} de ${mlQuery.data.minimumSamples}`}
                      />
                      <BreakdownList
                        items={[
                          { label: 'Negocios totales', value: mlQuery.data.totalBusinesses },
                          { label: 'Resultados etiquetados', value: mlQuery.data.labeledOutcomes },
                          { label: 'Resultados positivos', value: mlQuery.data.positiveOutcomes },
                          { label: 'Mínimo de muestras', value: mlQuery.data.minimumSamples },
                        ]}
                      />
                      {mlQuery.data.reasons.length > 0 ? (
                        <ul className="list-inside list-disc space-y-1 text-xs leading-relaxed text-ink-400">
                          {mlQuery.data.reasons.map((reason, index) => (
                            <li key={index}>{reason}</li>
                          ))}
                        </ul>
                      ) : null}
                    </>
                  )}
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle>Análisis recientes</CardTitle>
                </CardHeader>
                <CardContent>
                  {overviewQuery.data.recentAnalyses.length === 0 ? (
                    <p className="text-sm text-ink-400">
                      Aún no se han ejecutado análisis.
                    </p>
                  ) : (
                    <ul className="space-y-2.5">
                      {overviewQuery.data.recentAnalyses.map((analysis) => (
                        <li
                          key={analysis.id}
                          className="rounded-xl border border-white/[0.06] bg-white/[0.02] p-3"
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            {analysis.business ? (
                              <Link
                                href={`/prospectos/${analysis.business.id}`}
                                className="text-sm font-medium text-ink-100 hover:text-signal-400"
                              >
                                {analysis.business.name}
                              </Link>
                            ) : (
                              <span className="text-sm text-ink-200">Negocio</span>
                            )}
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
                            {analysis.analysisType} · {formatDateTime(analysis.createdAt)}
                          </p>
                          {analysis.error ? (
                            <p className="mt-1 text-xs text-red-300">{analysis.error}</p>
                          ) : null}
                        </li>
                      ))}
                    </ul>
                  )}
                </CardContent>
              </Card>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
