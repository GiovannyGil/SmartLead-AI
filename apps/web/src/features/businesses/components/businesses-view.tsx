'use client';

import * as React from 'react';
import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import {
  Building2,
  Filter,
  LayoutGrid,
  List,
  Plus,
  RefreshCw,
  Search,
  X,
} from 'lucide-react';
import { LEAD_STATUSES, LEAD_STATUS_LABELS, type LeadStatus } from '@smartlead/shared-constants';
import type { BusinessSummary } from '@smartlead/shared-types';
import { PageHeader } from '@/components/layout/page-header';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Field, Input, Select } from '@/components/ui/form';
import { LeadStatusBadge, ScoreBadge } from '@/components/ui/indicators';
import {
  EmptyState,
  ErrorState,
  LoadingState,
} from '@/components/ui/states';
import { useAuth } from '@/features/auth/auth-gate';
import { formatDate } from '@/lib/format';
import { cn } from '@/lib/utils';
import { getErrorMessage } from '@/services/api';
import {
  fetchBusinesses,
  fetchCategories,
  type BusinessListParams,
} from '@/services/businesses.service';
import { BusinessFormDialog } from './business-form-dialog';

const PAGE_SIZE = 20;

interface FiltersState {
  q: string;
  status: LeadStatus | '';
  categoryId: string;
  city: string;
  hasWebsite: '' | 'true' | 'false';
  hasContact: '' | 'true' | 'false';
  hasScore: '' | 'true' | 'false';
  scoreMin: string;
  sortBy: NonNullable<BusinessListParams['sortBy']>;
  sortOrder: NonNullable<BusinessListParams['sortOrder']>;
}

const INITIAL_FILTERS: FiltersState = {
  q: '',
  status: '',
  categoryId: '',
  city: '',
  hasWebsite: '',
  hasContact: '',
  hasScore: '',
  scoreMin: '',
  sortBy: 'updatedAt',
  sortOrder: 'desc',
};

function locationLabel(business: BusinessSummary): string {
  const primary =
    business.locations?.find((location) => location.isPrimary) ??
    business.locations?.[0];
  if (!primary) return 'Sin ubicación';
  const parts = [primary.city, primary.department, primary.country].filter(Boolean);
  return parts.length > 0 ? parts.join(', ') : 'Sin ubicación';
}

export function BusinessesView() {
  const { canWrite } = useAuth();
  const [filters, setFilters] = React.useState<FiltersState>(INITIAL_FILTERS);
  const [applied, setApplied] = React.useState<FiltersState>(INITIAL_FILTERS);
  const [page, setPage] = React.useState(1);
  const [view, setView] = React.useState<'cards' | 'table'>('cards');
  const [formOpen, setFormOpen] = React.useState(false);
  const [showFilters, setShowFilters] = React.useState(false);

  const categoriesQuery = useQuery({
    queryKey: ['categories'],
    queryFn: ({ signal }) => fetchCategories(false, signal),
  });

  const params: BusinessListParams = {
    q: applied.q.trim() || undefined,
    status: applied.status || undefined,
    categoryId: applied.categoryId || undefined,
    city: applied.city.trim() || undefined,
    hasWebsite: applied.hasWebsite ? applied.hasWebsite === 'true' : undefined,
    hasContact: applied.hasContact ? applied.hasContact === 'true' : undefined,
    hasScore: applied.hasScore ? applied.hasScore === 'true' : undefined,
    scoreMin: applied.scoreMin.trim() ? Number(applied.scoreMin) : undefined,
    sortBy: applied.sortBy,
    sortOrder: applied.sortOrder,
    page,
    pageSize: PAGE_SIZE,
  };

  const listQuery = useQuery({
    queryKey: ['businesses', params],
    queryFn: ({ signal }) => fetchBusinesses(params, signal),
  });

  function update<K extends keyof FiltersState>(key: K, value: FiltersState[K]) {
    setFilters((current) => ({ ...current, [key]: value }));
  }

  function applyFilters(event?: React.FormEvent) {
    event?.preventDefault();
    setPage(1);
    setApplied(filters);
  }

  function clearFilters() {
    setFilters(INITIAL_FILTERS);
    setApplied(INITIAL_FILTERS);
    setPage(1);
  }

  const hasActiveFilters =
    applied.q !== '' ||
    applied.status !== '' ||
    applied.categoryId !== '' ||
    applied.city !== '' ||
    applied.hasWebsite !== '' ||
    applied.hasContact !== '' ||
    applied.hasScore !== '' ||
    applied.scoreMin !== '';

  const data = listQuery.data;
  const items = data?.items ?? [];
  const totalPages = data?.totalPages ?? 1;

  return (
    <div className="space-y-6 sm:space-y-7">
      <PageHeader
        title="Prospectos"
        description="Gestiona los negocios descubiertos y su avance comercial. Cada ficha conserva fuentes, análisis, evidencias y scoring explicable."
        actions={
          <>
            <Button
              variant="secondary"
              onClick={() => void listQuery.refetch()}
              disabled={listQuery.isFetching}
            >
              <RefreshCw
                aria-hidden="true"
                className={listQuery.isFetching ? 'animate-spin' : undefined}
              />
              Actualizar
            </Button>
            {canWrite ? (
              <Button onClick={() => setFormOpen(true)}>
                <Plus aria-hidden="true" />
                Registrar negocio
              </Button>
            ) : null}
          </>
        }
      />

      <form
        onSubmit={applyFilters}
        className="rounded-2xl border border-white/[0.07] bg-surface p-4 shadow-panel sm:p-5"
      >
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
          <Field label="Buscar por nombre, dominio o descripción" className="flex-1">
            <div className="relative">
              <Search
                aria-hidden="true"
                className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-ink-500"
              />
              <Input
                value={filters.q}
                onChange={(event) => update('q', event.target.value)}
                placeholder="Ej. panadería, restaurante…"
                className="pl-9"
              />
            </div>
          </Field>
          <div className="flex flex-wrap gap-2">
            <Button type="submit">
              <Search aria-hidden="true" />
              Buscar
            </Button>
            <Button
              type="button"
              variant="secondary"
              aria-expanded={showFilters}
              onClick={() => setShowFilters((value) => !value)}
            >
              <Filter aria-hidden="true" />
              Filtros
              {hasActiveFilters ? (
                <span
                  aria-label="Filtros activos"
                  className="size-1.5 rounded-full bg-signal-400"
                />
              ) : null}
            </Button>
            {hasActiveFilters ? (
              <Button type="button" variant="ghost" onClick={clearFilters}>
                <X aria-hidden="true" />
                Limpiar
              </Button>
            ) : null}
          </div>
        </div>

        {showFilters ? (
          <div className="mt-5 grid gap-4 border-t border-white/[0.06] pt-5 sm:grid-cols-2 lg:grid-cols-4">
            <Field label="Estado comercial">
              <Select
                value={filters.status}
                onChange={(event) =>
                  update('status', event.target.value as FiltersState['status'])
                }
              >
                <option value="">Todos los estados</option>
                {LEAD_STATUSES.map((status) => (
                  <option key={status} value={status}>
                    {LEAD_STATUS_LABELS[status]}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="Categoría">
              <Select
                value={filters.categoryId}
                onChange={(event) => update('categoryId', event.target.value)}
              >
                <option value="">Todas</option>
                {(categoriesQuery.data ?? []).map((category) => (
                  <option key={category.id} value={category.id}>
                    {category.name}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="Ciudad">
              <Input
                value={filters.city}
                onChange={(event) => update('city', event.target.value)}
                placeholder="Ej. Medellín"
              />
            </Field>
            <Field label="Sitio web">
              <Select
                value={filters.hasWebsite}
                onChange={(event) =>
                  update('hasWebsite', event.target.value as FiltersState['hasWebsite'])
                }
              >
                <option value="">Sin filtro</option>
                <option value="true">Con sitio web</option>
                <option value="false">Sin sitio web</option>
              </Select>
            </Field>
            <Field label="Canales de contacto">
              <Select
                value={filters.hasContact}
                onChange={(event) =>
                  update('hasContact', event.target.value as FiltersState['hasContact'])
                }
              >
                <option value="">Sin filtro</option>
                <option value="true">Con contacto</option>
                <option value="false">Sin contacto</option>
              </Select>
            </Field>
            <Field label="Scoring">
              <Select
                value={filters.hasScore}
                onChange={(event) =>
                  update('hasScore', event.target.value as FiltersState['hasScore'])
                }
              >
                <option value="">Sin filtro</option>
                <option value="true">Con scoring</option>
                <option value="false">Sin scoring</option>
              </Select>
            </Field>
            <Field label="Score mínimo" hint="0 a 100">
              <Input
                type="number"
                min={0}
                max={100}
                value={filters.scoreMin}
                onChange={(event) => update('scoreMin', event.target.value)}
                placeholder="70"
              />
            </Field>
            <Field label="Ordenar por">
              <Select
                value={`${filters.sortBy}:${filters.sortOrder}`}
                onChange={(event) => {
                  const [sortBy, sortOrder] = event.target.value.split(':') as [
                    FiltersState['sortBy'],
                    FiltersState['sortOrder'],
                  ];
                  setFilters((current) => ({ ...current, sortBy, sortOrder }));
                }}
              >
                <option value="updatedAt:desc">Actualización reciente</option>
                <option value="createdAt:desc">Creación reciente</option>
                <option value="name:asc">Nombre (A-Z)</option>
                <option value="name:desc">Nombre (Z-A)</option>
                <option value="score:desc">Mayor score</option>
                <option value="score:asc">Menor score</option>
                <option value="leadStatus:asc">Estado comercial</option>
              </Select>
            </Field>
          </div>
        ) : null}
      </form>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-ink-400" aria-live="polite">
          {data
            ? `${data.total} prospecto(s) · página ${data.page} de ${Math.max(1, totalPages)}`
            : 'Cargando prospectos…'}
        </p>
        <div
          role="group"
          aria-label="Vista de prospectos"
          className="inline-flex rounded-lg border border-white/[0.07] bg-white/[0.02] p-1"
        >
          <button
            type="button"
            aria-pressed={view === 'cards'}
            onClick={() => setView('cards')}
            className={cn(
              'inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-medium transition-colors',
              view === 'cards'
                ? 'bg-signal-500/12 text-signal-400'
                : 'text-ink-400 hover:text-ink-200',
            )}
          >
            <LayoutGrid aria-hidden="true" className="size-3.5" />
            Tarjetas
          </button>
          <button
            type="button"
            aria-pressed={view === 'table'}
            onClick={() => setView('table')}
            className={cn(
              'inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-medium transition-colors',
              view === 'table'
                ? 'bg-signal-500/12 text-signal-400'
                : 'text-ink-400 hover:text-ink-200',
            )}
          >
            <List aria-hidden="true" className="size-3.5" />
            Tabla
          </button>
        </div>
      </div>

      {listQuery.isPending ? (
        <LoadingState label="Cargando prospectos…" />
      ) : listQuery.isError ? (
        <ErrorState
          message={getErrorMessage(listQuery.error)}
          onRetry={() => void listQuery.refetch()}
        />
      ) : items.length === 0 ? (
        <EmptyState
          icon={Building2}
          title={hasActiveFilters ? 'Sin resultados para estos filtros' : 'Aún no hay prospectos'}
          description={
            hasActiveFilters
              ? 'Ajusta los filtros o limpia la búsqueda para ver todos los negocios.'
              : 'Ejecuta una búsqueda en fuentes autorizadas o registra un negocio manualmente para comenzar.'
          }
          action={
            hasActiveFilters ? (
              <Button variant="secondary" onClick={clearFilters}>
                Limpiar filtros
              </Button>
            ) : canWrite ? (
              <Button onClick={() => setFormOpen(true)}>
                <Plus aria-hidden="true" />
                Registrar negocio
              </Button>
            ) : undefined
          }
        />
      ) : view === 'table' ? (
        <div className="overflow-x-auto rounded-2xl border border-white/[0.07] bg-surface shadow-panel">
          <table className="w-full min-w-[820px] text-left text-sm">
            <caption className="sr-only">
              Lista de prospectos con estado, score, categoría, ubicación y conteos
            </caption>
            <thead className="border-b border-white/[0.07] text-xs uppercase tracking-wide text-ink-500">
              <tr>
                <th scope="col" className="px-4 py-3 font-medium">Negocio</th>
                <th scope="col" className="px-4 py-3 font-medium">Estado</th>
                <th scope="col" className="px-4 py-3 font-medium">Score</th>
                <th scope="col" className="px-4 py-3 font-medium">Categoría</th>
                <th scope="col" className="px-4 py-3 font-medium">Ubicación</th>
                <th scope="col" className="px-4 py-3 font-medium">Datos</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/[0.05]">
              {items.map((business) => (
                <tr key={business.id} className="transition-colors hover:bg-white/[0.02]">
                  <td className="px-4 py-3">
                    <Link
                      href={`/prospectos/${business.id}`}
                      className="font-medium text-ink-100 hover:text-signal-400"
                    >
                      {business.name}
                    </Link>
                    {business.website ? (
                      <p className="mt-0.5 max-w-[220px] truncate text-xs text-ink-500">
                        {business.website}
                      </p>
                    ) : null}
                  </td>
                  <td className="px-4 py-3">
                    <LeadStatusBadge status={business.leadStatus} />
                  </td>
                  <td className="px-4 py-3">
                    <ScoreBadge score={business.currentScore?.score} />
                  </td>
                  <td className="px-4 py-3 text-ink-300">
                    {business.category?.name ?? '—'}
                  </td>
                  <td className="px-4 py-3 text-ink-400">{locationLabel(business)}</td>
                  <td className="px-4 py-3 text-xs text-ink-400">
                    {business.contactsCount} contacto(s) · {business.opportunitiesCount}{' '}
                    oportunidad(es)
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <ul className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {items.map((business) => (
            <li key={business.id}>
              <Link
                href={`/prospectos/${business.id}`}
                className="group flex h-full flex-col rounded-2xl border border-white/[0.07] bg-surface p-4 shadow-panel transition-colors hover:border-signal-500/25 sm:p-5"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <h2 className="truncate text-base font-semibold tracking-tight text-ink-100 group-hover:text-signal-400">
                      {business.name}
                    </h2>
                    <p className="mt-0.5 truncate text-xs text-ink-500">
                      {business.website ?? 'Sin sitio web'}
                    </p>
                  </div>
                  <ScoreBadge score={business.currentScore?.score} className="shrink-0" />
                </div>
                <div className="mt-3 flex flex-wrap items-center gap-2">
                  <LeadStatusBadge status={business.leadStatus} />
                  {business.category ? (
                    <Badge variant="neutral">{business.category.name}</Badge>
                  ) : null}
                </div>
                {business.description ? (
                  <p className="mt-3 line-clamp-2 text-sm leading-relaxed text-ink-400">
                    {business.description}
                  </p>
                ) : null}
                <dl className="mt-4 grid grid-cols-3 gap-2 border-t border-white/[0.06] pt-3 text-center">
                  <div>
                    <dt className="text-[10px] uppercase tracking-wide text-ink-500">
                      Contactos
                    </dt>
                    <dd className="text-sm font-semibold tabular-nums text-ink-200">
                      {business.contactsCount}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[10px] uppercase tracking-wide text-ink-500">
                      Oportunidades
                    </dt>
                    <dd className="text-sm font-semibold tabular-nums text-ink-200">
                      {business.opportunitiesCount}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[10px] uppercase tracking-wide text-ink-500">
                      Fuentes
                    </dt>
                    <dd className="text-sm font-semibold tabular-nums text-ink-200">
                      {business.sourcesCount}
                    </dd>
                  </div>
                </dl>
                <p className="mt-3 flex items-center justify-between gap-2 text-[11px] text-ink-500">
                  <span className="truncate">{locationLabel(business)}</span>
                  <span className="shrink-0">Actualizado {formatDate(business.updatedAt)}</span>
                </p>
              </Link>
            </li>
          ))}
        </ul>
      )}

      {data && totalPages > 1 ? (
        <nav
          aria-label="Paginación de prospectos"
          className="flex items-center justify-between gap-3"
        >
          <Button
            variant="secondary"
            size="sm"
            onClick={() => setPage((current) => Math.max(1, current - 1))}
            disabled={page <= 1}
          >
            Anterior
          </Button>
          <span className="text-xs text-ink-400">
            Página {data.page} de {totalPages}
          </span>
          <Button
            variant="secondary"
            size="sm"
            onClick={() => setPage((current) => Math.min(totalPages, current + 1))}
            disabled={page >= totalPages}
          >
            Siguiente
          </Button>
        </nav>
      ) : null}

      <BusinessFormDialog
        open={formOpen}
        onOpenChange={setFormOpen}
        business={null}
        categories={categoriesQuery.data ?? []}
      />
    </div>
  );
}
