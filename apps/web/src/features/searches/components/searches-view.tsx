'use client';

import * as React from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import Link from 'next/link';
import {
  ExternalLink,
  Pencil,
  Play,
  Plus,
  Radar,
  RefreshCw,
  Trash2,
} from 'lucide-react';
import type { SearchDto } from '@smartlead/shared-types';
import { PageHeader } from '@/components/layout/page-header';
import { Button } from '@/components/ui/button';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import {
  EmptyState,
  ErrorState,
  LoadingState,
  Spinner,
} from '@/components/ui/states';
import { useAuth } from '@/features/auth/auth-gate';
import { formatDateTime } from '@/lib/format';
import { getErrorMessage } from '@/services/api';
import { fetchCategories } from '@/services/businesses.service';
import {
  deleteSearch,
  executeSearch,
  fetchConnectors,
  fetchSearches,
} from '@/services/searches.service';
import { ConnectorsPanel } from './connectors-panel';
import {
  ExecutionDetailDialog,
  ExecutionStatusBadge,
} from './execution-detail-dialog';
import { SearchFormDialog } from './search-form-dialog';

function isActiveStatus(status: string): boolean {
  return status === 'PENDING' || status === 'QUEUED' || status === 'RUNNING';
}

function describeFilters(search: SearchDto): string[] {
  const filters = search.filters ?? {};
  const parts: string[] = [];
  const place = [filters.city, filters.department, filters.country]
    .filter(Boolean)
    .join(', ');
  if (place) parts.push(place);
  if (filters.keywords) parts.push(`Palabras: ${filters.keywords}`);
  if (filters.establishmentType) parts.push(`Tipo: ${filters.establishmentType}`);
  if (filters.hasWebsite !== undefined) {
    parts.push(filters.hasWebsite ? 'Con sitio web' : 'Sin sitio web');
  }
  if (filters.hasContactChannels !== undefined) {
    parts.push(
      filters.hasContactChannels ? 'Con contacto' : 'Sin canales de contacto',
    );
  }
  if (filters.sources?.length) {
    parts.push(`Fuentes: ${filters.sources.join(', ')}`);
  }
  if (filters.manualEntries?.trim()) {
    const lines = filters.manualEntries.trim().split(/\r?\n/).length;
    parts.push(`${lines} carga(s) manual(es)`);
  }
  if (filters.limit) parts.push(`Límite ${filters.limit}`);
  return parts;
}

export function SearchesView() {
  const { canWrite } = useAuth();
  const queryClient = useQueryClient();
  const [formOpen, setFormOpen] = React.useState(false);
  const [editing, setEditing] = React.useState<SearchDto | null>(null);
  const [executionId, setExecutionId] = React.useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = React.useState<SearchDto | null>(null);
  const [actionError, setActionError] = React.useState<string | null>(null);

  const searchesQuery = useQuery({
    queryKey: ['searches'],
    queryFn: ({ signal }) => fetchSearches(signal),
    refetchInterval: (q) => {
      const data = q.state.data;
      if (
        data?.some(
          (search) =>
            search.latestExecution &&
            isActiveStatus(search.latestExecution.status),
        )
      ) {
        return 3000;
      }
      return false;
    },
  });
  const connectorsQuery = useQuery({
    queryKey: ['searches', 'connectors'],
    queryFn: ({ signal }) => fetchConnectors(signal),
  });
  const categoriesQuery = useQuery({
    queryKey: ['categories'],
    queryFn: ({ signal }) => fetchCategories(false, signal),
  });

  const executeMutation = useMutation({
    mutationFn: (id: string) => executeSearch(id),
    onSuccess: async (execution) => {
      setActionError(null);
      setExecutionId(execution.id);
      await queryClient.invalidateQueries({ queryKey: ['searches'] });
    },
    onError: (error) => setActionError(getErrorMessage(error)),
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => deleteSearch(id),
    onSuccess: async () => {
      setDeleteTarget(null);
      setActionError(null);
      await queryClient.invalidateQueries({ queryKey: ['searches'] });
    },
    onError: (error) => setActionError(getErrorMessage(error)),
  });

  function openCreate() {
    setEditing(null);
    setFormOpen(true);
  }

  function openEdit(search: SearchDto) {
    setEditing(search);
    setFormOpen(true);
  }

  const searches = searchesQuery.data ?? [];
  const categories = categoriesQuery.data ?? [];
  const connectors = connectorsQuery.data ?? [];

  return (
    <div className="space-y-7 sm:space-y-8">
      <PageHeader
        title="Buscar negocios"
        description="Ejecuta búsquedas en fuentes autorizadas y observa el avance de la recolección. Los resultados se normalizan, deduplican y registran con su fuente antes de convertirse en prospectos."
        actions={
          <>
            <Button
              variant="secondary"
              onClick={() => {
                void searchesQuery.refetch();
                void connectorsQuery.refetch();
              }}
              disabled={searchesQuery.isFetching}
            >
              <RefreshCw
                aria-hidden="true"
                className={searchesQuery.isFetching ? 'animate-spin' : undefined}
              />
              Actualizar
            </Button>
            {canWrite ? (
              <Button onClick={openCreate}>
                <Plus aria-hidden="true" />
                Nueva búsqueda
              </Button>
            ) : null}
          </>
        }
      />

      {actionError ? (
        <ErrorState
          message={actionError}
          title="No se pudo completar la acción"
        />
      ) : null}

      <div className="grid gap-5 xl:grid-cols-[minmax(0,1.7fr)_minmax(0,1fr)]">
        <section aria-label="Búsquedas" className="space-y-4">
          {searchesQuery.isPending ? (
            <LoadingState label="Cargando búsquedas…" />
          ) : searchesQuery.isError ? (
            <ErrorState
              message={getErrorMessage(searchesQuery.error)}
              onRetry={() => void searchesQuery.refetch()}
            />
          ) : searches.length === 0 ? (
            <EmptyState
              icon={Radar}
              title="Aún no hay búsquedas"
              description="Crea una búsqueda con filtros geográficos y comerciales o registra negocios manualmente para empezar a construir tu base de prospectos."
              action={
                canWrite ? (
                  <Button onClick={openCreate}>
                    <Plus aria-hidden="true" />
                    Crear primera búsqueda
                  </Button>
                ) : undefined
              }
            />
          ) : (
            <ul className="space-y-3.5">
              {searches.map((search) => {
                const parts = describeFilters(search);
                const latest = search.latestExecution;
                const active = latest ? isActiveStatus(latest.status) : false;
                const isExecuting =
                  executeMutation.isPending &&
                  executeMutation.variables === search.id;
                return (
                  <li key={search.id} className="rounded-2xl border border-white/[0.07] bg-surface p-4 shadow-panel sm:p-5">
                    <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <h2 className="text-base font-semibold tracking-tight text-ink-100">
                            {search.name}
                          </h2>
                          {latest ? (
                            <ExecutionStatusBadge status={latest.status} />
                          ) : (
                            <span className="text-xs text-ink-500">
                              Sin ejecuciones
                            </span>
                          )}
                          {search.isSaved ? null : (
                            <span className="text-xs text-ink-500">
                              · No guardada
                            </span>
                          )}
                        </div>
                        {search.description ? (
                          <p className="mt-1 text-sm leading-relaxed text-ink-400">
                            {search.description}
                          </p>
                        ) : null}
                        {parts.length > 0 ? (
                          <ul className="mt-2 flex flex-wrap gap-1.5">
                            {parts.map((part) => (
                              <li
                                key={part}
                                className="rounded-md border border-white/[0.06] bg-white/[0.03] px-2 py-0.5 text-[11px] text-ink-400"
                              >
                                {part}
                              </li>
                            ))}
                          </ul>
                        ) : null}
                        <p className="mt-2 text-xs text-ink-500">
                          Creada el {formatDateTime(search.createdAt)}
                          {latest
                            ? ` · Última ejecución: ${formatDateTime(latest.createdAt)} · ${latest.foundCount} encontrado(s)`
                            : ''}
                        </p>
                      </div>
                      <div className="flex shrink-0 flex-wrap gap-2">
                        {latest ? (
                          <Button
                            variant="secondary"
                            size="sm"
                            onClick={() => setExecutionId(latest.id)}
                          >
                            Ver ejecución
                          </Button>
                        ) : null}
                        {canWrite ? (
                          <>
                            <Button
                              size="sm"
                              onClick={() => executeMutation.mutate(search.id)}
                              disabled={isExecuting || active}
                            >
                              {isExecuting ? (
                                <Spinner />
                              ) : (
                                <Play aria-hidden="true" />
                              )}
                              {active ? 'Ejecutando…' : 'Ejecutar'}
                            </Button>
                            <Button
                              variant="ghost"
                              size="icon"
                              aria-label={`Editar ${search.name}`}
                              onClick={() => openEdit(search)}
                            >
                              <Pencil aria-hidden="true" />
                            </Button>
                            <Button
                              variant="ghost"
                              size="icon"
                              aria-label={`Eliminar ${search.name}`}
                              onClick={() => {
                                setActionError(null);
                                setDeleteTarget(search);
                              }}
                            >
                              <Trash2 aria-hidden="true" />
                            </Button>
                          </>
                        ) : null}
                      </div>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}

          <div className="rounded-xl border border-white/[0.06] bg-white/[0.02] p-4 text-xs leading-relaxed text-ink-400">
            <p className="font-medium text-ink-300">¿Qué ocurre al ejecutar?</p>
            <p className="mt-1">
              Se generan trabajos por cada conector autorizado. Los negocios nuevos se
              crean con su fuente y los posibles duplicados se enriquecen sin
              sobrescribir datos verificados. Revisa los resultados en{' '}
              <Link
                href="/prospectos"
                className="inline-flex items-center gap-1 text-signal-400 hover:underline"
              >
                Prospectos
                <ExternalLink aria-hidden="true" className="size-3" />
              </Link>
              .
            </p>
          </div>
        </section>

        <div className="space-y-5">
          {connectorsQuery.isPending ? (
            <LoadingState label="Cargando conectores…" />
          ) : connectorsQuery.isError ? (
            <ErrorState
              message={getErrorMessage(connectorsQuery.error)}
              onRetry={() => void connectorsQuery.refetch()}
            />
          ) : (
            <ConnectorsPanel connectors={connectors} />
          )}
        </div>
      </div>

      <SearchFormDialog
        open={formOpen}
        onOpenChange={(open) => {
          setFormOpen(open);
          if (!open) setEditing(null);
        }}
        search={editing}
        connectors={connectors}
        categories={categories}
      />

      <ExecutionDetailDialog
        executionId={executionId}
        onClose={() => setExecutionId(null)}
      />

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onOpenChange={(open) => {
          if (!open) {
            setDeleteTarget(null);
            setActionError(null);
          }
        }}
        title="Eliminar búsqueda"
        description={`Se eliminará la búsqueda "${deleteTarget?.name ?? ''}" y su historial de ejecuciones. Los prospectos ya descubiertos se conservan.`}
        confirmLabel="Eliminar búsqueda"
        isPending={deleteMutation.isPending}
        error={deleteTarget ? actionError : null}
        onConfirm={() => {
          if (deleteTarget) deleteMutation.mutate(deleteTarget.id);
        }}
      />
    </div>
  );
}
