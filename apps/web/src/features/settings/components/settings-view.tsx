'use client';

import * as React from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Bot,
  Database,
  Pencil,
  Plus,
  RefreshCw,
  Save,
  Star,
  Trash2,
  Wrench,
} from 'lucide-react';
import type {
  BusinessCategoryDto,
  ModelConfigurationDto,
  ScoringWeightsInput,
} from '@smartlead/shared-types';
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
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { CheckboxField, Field, Input } from '@/components/ui/form';
import {
  Alert,
  EmptyState,
  ErrorState,
  LoadingState,
  Spinner,
} from '@/components/ui/states';
import { Tabs } from '@/components/ui/tabs';
import { useAuth } from '@/features/auth/auth-gate';
import { formatDateTime } from '@/lib/format';
import { getErrorMessage } from '@/services/api';
import {
  deleteModelConfig,
  fetchAiStatus,
  fetchModelConfigs,
  updateModelConfig,
} from '@/services/ai.service';
import {
  deleteCategory,
  fetchCategories,
} from '@/services/businesses.service';
import {
  fetchAuditLogs,
  fetchSettings,
  updateProviderSettings,
  updateScoringSettings,
} from '@/services/settings.service';
import { CategoryDialog } from './category-dialog';
import { ModelConfigDialog } from './model-config-dialog';

type TabId = 'general' | 'ia' | 'categorias' | 'auditoria';

const WEIGHT_FIELDS: Array<{
  key: keyof Omit<ScoringWeightsInput, 'highPotentialThreshold'>;
  label: string;
  description: string;
}> = [
  {
    key: 'opportunities',
    label: 'Oportunidades detectadas',
    description: 'Cantidad y calidad de oportunidades con evidencia.',
  },
  {
    key: 'informationQuality',
    label: 'Calidad de la información',
    description: 'Integridad de datos, fuentes y verificación.',
  },
  {
    key: 'digitalPresence',
    label: 'Presencia digital',
    description: 'Brechas y señales del sitio web.',
  },
  {
    key: 'contactability',
    label: 'Contactabilidad',
    description: 'Canales disponibles y no excluidos.',
  },
  {
    key: 'serviceCompatibility',
    label: 'Compatibilidad de servicios',
    description: 'Ajuste con el catálogo de servicios.',
  },
  {
    key: 'needEvidence',
    label: 'Evidencia de necesidad',
    description: 'Respaldo concreto de una necesidad comercial.',
  },
];

interface WeightFormState {
  opportunities: string;
  informationQuality: string;
  digitalPresence: string;
  contactability: string;
  serviceCompatibility: string;
  needEvidence: string;
  highPotentialThreshold: string;
}

interface ConfirmRequest {
  title: string;
  description: string;
  confirmLabel: string;
  action: () => Promise<unknown>;
}

export function SettingsView() {
  const { canWrite, isAdmin } = useAuth();
  const queryClient = useQueryClient();
  const [tab, setTab] = React.useState<TabId>('general');
  const [actionError, setActionError] = React.useState<string | null>(null);
  const [notice, setNotice] = React.useState<string | null>(null);
  const [confirm, setConfirm] = React.useState<ConfirmRequest | null>(null);

  // Scoring y proveedores
  const [weightEdits, setWeightEdits] = React.useState<WeightFormState | null>(null);
  const [providerEdits, setProviderEdits] = React.useState<Record<
    string,
    boolean
  > | null>(null);

  // Modelos
  const [modelDialog, setModelDialog] = React.useState<{
    open: boolean;
    config: ModelConfigurationDto | null;
  }>({ open: false, config: null });

  // Categorías
  const [categoryDialog, setCategoryDialog] = React.useState<{
    open: boolean;
    category: BusinessCategoryDto | null;
  }>({ open: false, category: null });

  // Auditoría
  const [auditAction, setAuditAction] = React.useState('');
  const [auditEntityType, setAuditEntityType] = React.useState('');
  const [appliedAudit, setAppliedAudit] = React.useState({
    action: '',
    entityType: '',
  });
  const [auditPage, setAuditPage] = React.useState(1);

  const settingsQuery = useQuery({
    queryKey: ['settings'],
    queryFn: ({ signal }) => fetchSettings(signal),
  });
  const aiStatusQuery = useQuery({
    queryKey: ['ai', 'status'],
    queryFn: ({ signal }) => fetchAiStatus(signal),
  });
  const modelsQuery = useQuery({
    queryKey: ['ai', 'models'],
    queryFn: ({ signal }) => fetchModelConfigs(signal),
    enabled: tab === 'ia' && isAdmin,
  });
  const categoriesQuery = useQuery({
    queryKey: ['categories', 'all'],
    queryFn: ({ signal }) => fetchCategories(true, signal),
    enabled: tab === 'categorias',
  });
  const auditQuery = useQuery({
    queryKey: ['audit', { ...appliedAudit, auditPage }],
    queryFn: ({ signal }) =>
      fetchAuditLogs(
        {
          page: auditPage,
          pageSize: 25,
          action: appliedAudit.action || undefined,
          entityType: appliedAudit.entityType || undefined,
        },
        signal,
      ),
    enabled: tab === 'auditoria' && isAdmin,
  });

  const settings = settingsQuery.data;
  const weights: WeightFormState = weightEdits ?? {
    opportunities: String(settings?.scoring.opportunities ?? 25),
    informationQuality: String(settings?.scoring.informationQuality ?? 15),
    digitalPresence: String(settings?.scoring.digitalPresence ?? 20),
    contactability: String(settings?.scoring.contactability ?? 15),
    serviceCompatibility: String(settings?.scoring.serviceCompatibility ?? 15),
    needEvidence: String(settings?.scoring.needEvidence ?? 10),
    highPotentialThreshold: String(settings?.scoring.highPotentialThreshold ?? 70),
  };
  const providers = providerEdits ?? settings?.providers ?? {};

  const scoringMutation = useMutation({
    mutationFn: () => {
      const payload: ScoringWeightsInput = {
        opportunities: Number(weights.opportunities),
        informationQuality: Number(weights.informationQuality),
        digitalPresence: Number(weights.digitalPresence),
        contactability: Number(weights.contactability),
        serviceCompatibility: Number(weights.serviceCompatibility),
        needEvidence: Number(weights.needEvidence),
        highPotentialThreshold: Number(weights.highPotentialThreshold),
      };
      for (const [key, value] of Object.entries(payload)) {
        if (!Number.isFinite(value)) {
          throw new Error(`El valor de ${key} debe ser numérico.`);
        }
      }
      return updateScoringSettings(payload);
    },
    onSuccess: async () => {
      setActionError(null);
      setNotice('Pesos de scoring actualizados. Los próximos cálculos usarán los nuevos valores.');
      await queryClient.invalidateQueries({ queryKey: ['settings'] });
    },
    onError: (error) => {
      setNotice(null);
      setActionError(getErrorMessage(error));
    },
  });

  const providersMutation = useMutation({
    mutationFn: () => updateProviderSettings(providers),
    onSuccess: async () => {
      setActionError(null);
      setNotice('Disponibilidad de fuentes actualizada.');
      await queryClient.invalidateQueries({ queryKey: ['settings'] });
      await queryClient.invalidateQueries({ queryKey: ['searches', 'connectors'] });
    },
    onError: (error) => {
      setNotice(null);
      setActionError(getErrorMessage(error));
    },
  });

  const confirmMutation = useMutation({
    mutationFn: (action: () => Promise<unknown>) => action(),
    onSuccess: async () => {
      setConfirm(null);
      setActionError(null);
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['ai', 'models'] }),
        queryClient.invalidateQueries({ queryKey: ['ai', 'status'] }),
        queryClient.invalidateQueries({ queryKey: ['categories'] }),
        queryClient.invalidateQueries({ queryKey: ['audit'] }),
      ]);
    },
    onError: (error) => setActionError(getErrorMessage(error)),
  });

  const defaultModelMutation = useMutation({
    mutationFn: (id: string) => updateModelConfig(id, { isDefault: true, isActive: true }),
    onSuccess: async () => {
      setActionError(null);
      setNotice('Modelo predeterminado actualizado.');
      await queryClient.invalidateQueries({ queryKey: ['ai', 'models'] });
      await queryClient.invalidateQueries({ queryKey: ['ai', 'status'] });
    },
    onError: (error) => setActionError(getErrorMessage(error)),
  });

  const tabs = [
    { id: 'general', label: 'Scoring y fuentes' },
    { id: 'ia', label: 'IA y modelos' },
    { id: 'categorias', label: 'Categorías' },
    ...(isAdmin ? [{ id: 'auditoria', label: 'Auditoría' }] : []),
  ];

  const weightSum = WEIGHT_FIELDS.reduce((total, field) => {
    const value = Number(weights[field.key]);
    return total + (Number.isFinite(value) ? value : 0);
  }, 0);

  return (
    <div className="space-y-6 sm:space-y-7">
      <PageHeader
        title="Configuración"
        description="Ajusta el scoring explicable, las fuentes habilitadas, los modelos locales de Ollama, las categorías y consulta la auditoría de operaciones."
        actions={
          <Button
            variant="secondary"
            onClick={() => {
              setWeightEdits(null);
              setProviderEdits(null);
              void settingsQuery.refetch();
              void aiStatusQuery.refetch();
            }}
            disabled={settingsQuery.isFetching}
          >
            <RefreshCw
              aria-hidden="true"
              className={settingsQuery.isFetching ? 'animate-spin' : undefined}
            />
            Actualizar
          </Button>
        }
      />

      {actionError && !confirm ? <Alert variant="error">{actionError}</Alert> : null}
      {notice ? <Alert variant="success">{notice}</Alert> : null}

      <Tabs
        tabs={tabs}
        active={tab}
        onChange={(id) => setTab(id as TabId)}
        ariaLabel="Secciones de configuración"
      />

      {/* GENERAL */}
      {tab === 'general' ? (
        settingsQuery.isPending ? (
          <LoadingState label="Cargando configuración…" />
        ) : settingsQuery.isError ? (
          <ErrorState
            message={getErrorMessage(settingsQuery.error)}
            onRetry={() => void settingsQuery.refetch()}
          />
        ) : settings ? (
          <div className="grid gap-5 xl:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)]">
            <Card>
              <CardHeader>
                <CardTitle>Pesos del scoring explicable</CardTitle>
                <CardDescription>
                  El scoring es determinista y suma 100 puntos. Ajusta cuánto aporta cada
                  factor y el umbral de «alto potencial». Los cambios aplican a los
                  próximos cálculos y quedan auditados.
                </CardDescription>
              </CardHeader>
              <CardContent>
                <form
                  className="space-y-5"
                  onSubmit={(event) => {
                    event.preventDefault();
                    setNotice(null);
                    scoringMutation.mutate();
                  }}
                >
                  <div className="grid gap-4 sm:grid-cols-2">
                    {WEIGHT_FIELDS.map((field) => (
                      <Field
                        key={field.key}
                        label={field.label}
                        hint={field.description}
                      >
                        <Input
                          type="number"
                          min={0}
                          max={field.key === 'opportunities' ? 60 : 40}
                          value={weights[field.key]}
                          onChange={(event) =>
                            setWeightEdits((current) => ({
                              ...(current ?? weights),
                              [field.key]: event.target.value,
                            }))
                          }
                          disabled={!isAdmin || scoringMutation.isPending}
                        />
                      </Field>
                    ))}
                    <Field
                      label="Umbral de alto potencial"
                      hint="Score mínimo (50 a 95) para clasificar como alto potencial."
                    >
                      <Input
                        type="number"
                        min={50}
                        max={95}
                        value={weights.highPotentialThreshold}
                        onChange={(event) =>
                          setWeightEdits((current) => ({
                            ...(current ?? weights),
                            highPotentialThreshold: event.target.value,
                          }))
                        }
                        disabled={!isAdmin || scoringMutation.isPending}
                      />
                    </Field>
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-white/[0.06] bg-white/[0.02] px-3.5 py-2.5">
                    <p className="text-xs text-ink-400">
                      Suma de pesos:{' '}
                      <span
                        className={
                          weightSum === 100
                            ? 'font-semibold text-signal-400'
                            : 'font-semibold text-amber-300'
                        }
                      >
                        {weightSum}
                      </span>{' '}
                      / 100
                      {weightSum !== 100
                        ? ' · el motor normaliza los pesos si no suman 100.'
                        : ''}
                    </p>
                    {isAdmin ? (
                      <Button type="submit" size="sm" disabled={scoringMutation.isPending}>
                        {scoringMutation.isPending ? (
                          <Spinner />
                        ) : (
                          <Save aria-hidden="true" />
                        )}
                        Guardar scoring
                      </Button>
                    ) : (
                      <Badge variant="neutral">Solo administradores editan</Badge>
                    )}
                  </div>
                </form>
              </CardContent>
            </Card>

            <div className="space-y-5">
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <Database aria-hidden="true" className="size-4 text-signal-400" />
                    Fuentes de recolección
                  </CardTitle>
                  <CardDescription>
                    Habilita o deshabilita conectores. Las fuentes no disponibles por
                    cumplimiento nunca se habilitan desde aquí.
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-3">
                  {settings.connectors.map((connector) => (
                    <CheckboxField
                      key={connector.id}
                      label={connector.name}
                      description={
                        connector.available
                          ? connector.description
                          : connector.reason ?? 'No disponible por restricciones de cumplimiento.'
                      }
                      checked={providers[connector.id] !== false}
                      disabled={!isAdmin || !connector.available}
                      onChange={(event) =>
                        setProviderEdits((current) => ({
                          ...(current ?? providers),
                          [connector.id]: event.target.checked,
                        }))
                      }
                    />
                  ))}
                  {isAdmin ? (
                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={() => {
                        setNotice(null);
                        providersMutation.mutate();
                      }}
                      disabled={providersMutation.isPending}
                    >
                      {providersMutation.isPending ? <Spinner /> : <Save aria-hidden="true" />}
                      Guardar fuentes
                    </Button>
                  ) : null}
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <Wrench aria-hidden="true" className="size-4 text-signal-400" />
                    Entorno de la aplicación
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <dl className="grid gap-3 text-sm sm:grid-cols-2">
                    <div>
                      <dt className="text-xs text-ink-500">Versión</dt>
                      <dd className="mt-0.5 font-mono text-xs text-ink-200">
                        {settings.app.version}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-xs text-ink-500">Entorno</dt>
                      <dd className="mt-0.5 font-mono text-xs text-ink-200">
                        {settings.app.nodeEnv}
                      </dd>
                    </div>
                    <div className="sm:col-span-2">
                      <dt className="text-xs text-ink-500">URL web</dt>
                      <dd className="mt-0.5 truncate font-mono text-xs text-ink-200">
                        {settings.app.webUrl}
                      </dd>
                    </div>
                    <div className="sm:col-span-2">
                      <dt className="text-xs text-ink-500">Worker Python</dt>
                      <dd className="mt-0.5 truncate font-mono text-xs text-ink-200">
                        {settings.app.workerUrl}
                      </dd>
                    </div>
                    <div className="sm:col-span-2">
                      <dt className="text-xs text-ink-500">Ollama</dt>
                      <dd className="mt-0.5 truncate font-mono text-xs text-ink-200">
                        {settings.app.ollamaBaseUrl}
                      </dd>
                    </div>
                  </dl>
                </CardContent>
              </Card>
            </div>
          </div>
        ) : null
      ) : null}

      {/* IA */}
      {tab === 'ia' ? (
        <div className="space-y-5">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Bot aria-hidden="true" className="size-4 text-signal-400" />
                Estado de Ollama
              </CardTitle>
              <CardDescription>
                Todo el análisis con IA se ejecuta contra tu servidor Ollama local. No se
                envían datos a proveedores externos.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              {aiStatusQuery.isPending ? (
                <p className="text-sm text-ink-400">Consultando Ollama…</p>
              ) : aiStatusQuery.isError ? (
                <Alert variant="warning">{getErrorMessage(aiStatusQuery.error)}</Alert>
              ) : (
                <>
                  <div className="flex flex-wrap items-center gap-2 text-sm">
                    <Badge variant={aiStatusQuery.data.available ? 'signal' : 'danger'}>
                      {aiStatusQuery.data.available ? 'Disponible' : 'No disponible'}
                    </Badge>
                    <span className="text-ink-300">
                      URL: <span className="font-mono text-xs">{aiStatusQuery.data.baseUrl}</span>
                    </span>
                    <span className="text-ink-300">
                      Modelo configurado:{' '}
                      <span className="font-mono text-xs">
                        {aiStatusQuery.data.configuredModel}
                      </span>
                    </span>
                  </div>
                  <p className="text-sm leading-relaxed text-ink-400">
                    {aiStatusQuery.data.detail}
                  </p>
                  {aiStatusQuery.data.installedModels.length > 0 ? (
                    <div>
                      <p className="text-xs text-ink-500">Modelos instalados</p>
                      <ul className="mt-1.5 flex flex-wrap gap-1.5">
                        {aiStatusQuery.data.installedModels.map((model) => (
                          <li key={model}>
                            <Badge variant="neutral" className="font-mono">
                              {model}
                            </Badge>
                          </li>
                        ))}
                      </ul>
                    </div>
                  ) : null}
                </>
              )}
            </CardContent>
          </Card>

          {isAdmin ? (
            <Card>
              <CardHeader className="flex-row items-start justify-between gap-3">
                <div>
                  <CardTitle>Configuraciones de modelo</CardTitle>
                  <CardDescription>
                    Se elige primero la configuración predeterminada activa; si no existe,
                    la activa más reciente; si no, las variables de entorno.
                  </CardDescription>
                </div>
                <Button
                  size="sm"
                  onClick={() => setModelDialog({ open: true, config: null })}
                >
                  <Plus aria-hidden="true" />
                  Nueva configuración
                </Button>
              </CardHeader>
              <CardContent>
                {modelsQuery.isPending ? (
                  <LoadingState label="Cargando configuraciones…" />
                ) : modelsQuery.isError ? (
                  <ErrorState
                    message={getErrorMessage(modelsQuery.error)}
                    onRetry={() => void modelsQuery.refetch()}
                  />
                ) : modelsQuery.data.length === 0 ? (
                  <EmptyState
                    icon={Bot}
                    title="Sin configuraciones guardadas"
                    description="Se usarán OLLAMA_BASE_URL y OLLAMA_MODEL del entorno. Crea una configuración para elegir el modelo desde la interfaz."
                    action={
                      <Button onClick={() => setModelDialog({ open: true, config: null })}>
                        <Plus aria-hidden="true" />
                        Nueva configuración
                      </Button>
                    }
                  />
                ) : (
                  <ul className="space-y-3">
                    {modelsQuery.data.map((config) => (
                      <li
                        key={config.id}
                        className="rounded-xl border border-white/[0.06] bg-white/[0.02] p-4"
                      >
                        <div className="flex flex-wrap items-start justify-between gap-3">
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-2">
                              <p className="text-sm font-semibold text-ink-100">
                                {config.name}
                              </p>
                              {config.isDefault ? (
                                <Badge variant="signal">Predeterminada</Badge>
                              ) : null}
                              <Badge variant={config.isActive ? 'info' : 'neutral'}>
                                {config.isActive ? 'Activa' : 'Inactiva'}
                              </Badge>
                            </div>
                            <p className="mt-1.5 font-mono text-xs text-ink-300">
                              {config.model} · {config.baseUrl}
                            </p>
                            <p className="mt-1 text-xs text-ink-500">
                              Temperatura {config.temperature} · timeout{' '}
                              {config.timeoutMs} ms
                              {config.maxTokens ? ` · máx. ${config.maxTokens} tokens` : ''}
                            </p>
                          </div>
                          <div className="flex flex-wrap gap-1.5">
                            {!config.isDefault ? (
                              <Button
                                variant="secondary"
                                size="sm"
                                onClick={() => defaultModelMutation.mutate(config.id)}
                                disabled={defaultModelMutation.isPending}
                              >
                                <Star aria-hidden="true" />
                                Predeterminar
                              </Button>
                            ) : null}
                            <Button
                              variant="ghost"
                              size="icon"
                              aria-label={`Editar ${config.name}`}
                              onClick={() => setModelDialog({ open: true, config })}
                            >
                              <Pencil aria-hidden="true" />
                            </Button>
                            <Button
                              variant="ghost"
                              size="icon"
                              aria-label={`Eliminar ${config.name}`}
                              onClick={() =>
                                setConfirm({
                                  title: 'Eliminar configuración de modelo',
                                  description: `Se eliminará "${config.name}". Los análisis ya guardados no se modifican.`,
                                  confirmLabel: 'Eliminar configuración',
                                  action: () => deleteModelConfig(config.id),
                                })
                              }
                            >
                              <Trash2 aria-hidden="true" />
                            </Button>
                          </div>
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
              </CardContent>
            </Card>
          ) : (
            <Alert variant="info">
              Solo los administradores pueden crear o modificar configuraciones de modelo.
            </Alert>
          )}
        </div>
      ) : null}

      {/* CATEGORIAS */}
      {tab === 'categorias' ? (
        <Card>
          <CardHeader className="flex-row items-start justify-between gap-3">
            <div>
              <CardTitle>Categorías comerciales</CardTitle>
              <CardDescription>
                Catálogo configurable para clasificar negocios y filtrar búsquedas.
              </CardDescription>
            </div>
            {canWrite ? (
              <Button
                size="sm"
                onClick={() => setCategoryDialog({ open: true, category: null })}
              >
                <Plus aria-hidden="true" />
                Nueva categoría
              </Button>
            ) : null}
          </CardHeader>
          <CardContent>
            {categoriesQuery.isPending ? (
              <LoadingState label="Cargando categorías…" />
            ) : categoriesQuery.isError ? (
              <ErrorState
                message={getErrorMessage(categoriesQuery.error)}
                onRetry={() => void categoriesQuery.refetch()}
              />
            ) : categoriesQuery.data.length === 0 ? (
              <EmptyState
                title="Sin categorías"
                description="Crea categorías para organizar los negocios que descubras."
              />
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[640px] text-left text-sm">
                  <caption className="sr-only">Categorías comerciales</caption>
                  <thead className="border-b border-white/[0.07] text-xs uppercase tracking-wide text-ink-500">
                    <tr>
                      <th scope="col" className="px-3 py-2.5 font-medium">Nombre</th>
                      <th scope="col" className="px-3 py-2.5 font-medium">Slug</th>
                      <th scope="col" className="px-3 py-2.5 font-medium">Padre</th>
                      <th scope="col" className="px-3 py-2.5 font-medium">Estado</th>
                      <th scope="col" className="px-3 py-2.5 font-medium text-right">
                        Acciones
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/[0.05]">
                    {categoriesQuery.data.map((category) => (
                      <tr key={category.id} className="hover:bg-white/[0.02]">
                        <td className="px-3 py-2.5">
                          <p className="font-medium text-ink-100">{category.name}</p>
                          {category.description ? (
                            <p className="text-xs text-ink-500">{category.description}</p>
                          ) : null}
                        </td>
                        <td className="px-3 py-2.5 font-mono text-xs text-ink-400">
                          {category.slug}
                        </td>
                        <td className="px-3 py-2.5 text-ink-400">
                          {category.parent?.name ?? '—'}
                        </td>
                        <td className="px-3 py-2.5">
                          <Badge variant={category.isActive ? 'signal' : 'neutral'}>
                            {category.isActive ? 'Activa' : 'Inactiva'}
                          </Badge>
                        </td>
                        <td className="px-3 py-2.5">
                          <div className="flex justify-end gap-1">
                            {canWrite ? (
                              <Button
                                variant="ghost"
                                size="icon"
                                aria-label={`Editar ${category.name}`}
                                onClick={() =>
                                  setCategoryDialog({ open: true, category })
                                }
                              >
                                <Pencil aria-hidden="true" />
                              </Button>
                            ) : null}
                            {isAdmin ? (
                              <Button
                                variant="ghost"
                                size="icon"
                                aria-label={`Eliminar ${category.name}`}
                                onClick={() =>
                                  setConfirm({
                                    title: 'Eliminar categoría',
                                    description: `Se eliminará la categoría "${category.name}". Si tiene negocios asociados, el API puede rechazar la operación.`,
                                    confirmLabel: 'Eliminar categoría',
                                    action: () => deleteCategory(category.id),
                                  })
                                }
                              >
                                <Trash2 aria-hidden="true" />
                              </Button>
                            ) : null}
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </CardContent>
        </Card>
      ) : null}

      {/* AUDITORIA */}
      {tab === 'auditoria' && isAdmin ? (
        <Card>
          <CardHeader>
            <CardTitle>Auditoría de operaciones</CardTitle>
            <CardDescription>
              Registro de accesos y cambios sensibles. Solo visible para administradores.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <form
              className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto] sm:items-end"
              onSubmit={(event) => {
                event.preventDefault();
                setAuditPage(1);
                setAppliedAudit({
                  action: auditAction.trim(),
                  entityType: auditEntityType.trim(),
                });
              }}
            >
              <Field label="Acción contiene">
                <Input
                  value={auditAction}
                  onChange={(event) => setAuditAction(event.target.value)}
                  placeholder="auth.login, business.created…"
                />
              </Field>
              <Field label="Tipo de entidad">
                <Input
                  value={auditEntityType}
                  onChange={(event) => setAuditEntityType(event.target.value)}
                  placeholder="Business, Proposal, User…"
                />
              </Field>
              <Button type="submit" variant="secondary">
                Filtrar
              </Button>
            </form>

            {auditQuery.isPending ? (
              <LoadingState label="Cargando auditoría…" />
            ) : auditQuery.isError ? (
              <ErrorState
                message={getErrorMessage(auditQuery.error)}
                onRetry={() => void auditQuery.refetch()}
              />
            ) : auditQuery.data.items.length === 0 ? (
              <EmptyState
                title="Sin registros de auditoría"
                description="Las operaciones sensibles aparecerán aquí con su actor, acción y metadatos."
              />
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[820px] text-left text-sm">
                  <caption className="sr-only">Registro de auditoría</caption>
                  <thead className="border-b border-white/[0.07] text-xs uppercase tracking-wide text-ink-500">
                    <tr>
                      <th scope="col" className="px-3 py-2.5 font-medium">Fecha</th>
                      <th scope="col" className="px-3 py-2.5 font-medium">Actor</th>
                      <th scope="col" className="px-3 py-2.5 font-medium">Acción</th>
                      <th scope="col" className="px-3 py-2.5 font-medium">Entidad</th>
                      <th scope="col" className="px-3 py-2.5 font-medium">Detalle</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/[0.05]">
                    {auditQuery.data.items.map((entry) => (
                      <tr key={entry.id} className="align-top hover:bg-white/[0.02]">
                        <td className="whitespace-nowrap px-3 py-2.5 text-xs text-ink-400">
                          {formatDateTime(entry.createdAt)}
                        </td>
                        <td className="px-3 py-2.5 text-xs text-ink-300">
                          {entry.actor?.email ?? entry.actorId ?? 'Sistema'}
                        </td>
                        <td className="px-3 py-2.5">
                          <span className="font-mono text-xs text-signal-400">
                            {entry.action}
                          </span>
                        </td>
                        <td className="px-3 py-2.5 text-xs text-ink-300">
                          {entry.entityType}
                          {entry.entityId ? (
                            <span className="block max-w-[160px] truncate font-mono text-[11px] text-ink-500">
                              {entry.entityId}
                            </span>
                          ) : null}
                        </td>
                        <td className="px-3 py-2.5">
                          {entry.metadata ? (
                            <details>
                              <summary className="cursor-pointer text-xs text-ink-400 hover:text-ink-200">
                                Ver metadatos
                              </summary>
                              <pre className="mt-1 max-h-40 max-w-md overflow-auto rounded-lg bg-graphite-950/70 p-2 font-mono text-[10px] leading-relaxed text-ink-300">
                                {JSON.stringify(entry.metadata, null, 2)}
                              </pre>
                            </details>
                          ) : (
                            <span className="text-xs text-ink-500">—</span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            {auditQuery.data && auditQuery.data.totalPages > 1 ? (
              <nav
                aria-label="Paginación de auditoría"
                className="flex items-center justify-between gap-3"
              >
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => setAuditPage((page) => Math.max(1, page - 1))}
                  disabled={auditPage <= 1}
                >
                  Anterior
                </Button>
                <span className="text-xs text-ink-400">
                  Página {auditQuery.data.page} de {auditQuery.data.totalPages} ·{' '}
                  {auditQuery.data.total} registro(s)
                </span>
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() =>
                    setAuditPage((page) =>
                      Math.min(auditQuery.data.totalPages, page + 1),
                    )
                  }
                  disabled={auditPage >= auditQuery.data.totalPages}
                >
                  Siguiente
                </Button>
              </nav>
            ) : null}
          </CardContent>
        </Card>
      ) : null}

      <ModelConfigDialog
        open={modelDialog.open}
        onOpenChange={(open) =>
          setModelDialog({ open, config: open ? modelDialog.config : null })
        }
        config={modelDialog.config}
        installedModels={aiStatusQuery.data?.installedModels ?? []}
      />
      <CategoryDialog
        open={categoryDialog.open}
        onOpenChange={(open) =>
          setCategoryDialog({ open, category: open ? categoryDialog.category : null })
        }
        category={categoryDialog.category}
        categories={categoriesQuery.data ?? []}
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
