'use client';

import * as React from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Search } from 'lucide-react';
import {
  LEAD_STATUSES,
  LEAD_STATUS_LABELS,
  type LeadStatus,
} from '@smartlead/shared-constants';
import type { CampaignDetail } from '@smartlead/shared-types';
import { Alert, Spinner } from '@/components/ui/states';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { CheckboxField, Field, Input, Select } from '@/components/ui/form';
import { getErrorMessage } from '@/services/api';
import {
  fetchBusinesses,
  fetchCategories,
} from '@/services/businesses.service';
import { addCampaignBusinesses } from '@/services/proposals.service';

interface AddBusinessesDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  campaign: CampaignDetail;
}

export function AddBusinessesDialog(props: AddBusinessesDialogProps) {
  const { open, onOpenChange, campaign } = props;
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      {open ? (
        <AddBusinessesContent key={campaign.id} campaign={campaign} />
      ) : null}
    </Dialog>
  );
}

function AddBusinessesContent({ campaign }: { campaign: CampaignDetail }) {
  const queryClient = useQueryClient();
  const [filterStatus, setFilterStatus] = React.useState<LeadStatus | ''>('');
  const [filterCategoryId, setFilterCategoryId] = React.useState('');
  const [filterCity, setFilterCity] = React.useState('');
  const [scoreMin, setScoreMin] = React.useState('');
  const [search, setSearch] = React.useState('');
  const [appliedSearch, setAppliedSearch] = React.useState('');
  const [selected, setSelected] = React.useState<string[]>([]);
  const [localError, setLocalError] = React.useState<string | null>(null);
  const [notice, setNotice] = React.useState<string | null>(null);

  const existingIds = React.useMemo(
    () => new Set(campaign.businesses.map((item) => item.businessId)),
    [campaign.businesses],
  );

  const categoriesQuery = useQuery({
    queryKey: ['categories'],
    queryFn: ({ signal }) => fetchCategories(false, signal),
  });

  const businessesQuery = useQuery({
    queryKey: ['businesses', 'campaign-picker', appliedSearch],
    queryFn: ({ signal }) =>
      fetchBusinesses(
        {
          q: appliedSearch || undefined,
          sortBy: 'name',
          sortOrder: 'asc',
          page: 1,
          pageSize: 50,
        },
        signal,
      ),
  });

  const savedFilter = (campaign.filter ?? null) as Record<string, unknown> | null;

  const mutation = useMutation({
    mutationFn: async (payload: {
      businessIds?: string[];
      filter?: Record<string, unknown>;
      applyFilter?: boolean;
    }) => addCampaignBusinesses(campaign.id, payload),
    onSuccess: async (updated) => {
      setLocalError(null);
      setSelected([]);
      const added = updated.businesses.length - campaign.businesses.length;
      setNotice(
        added > 0
          ? `Se agregaron ${added} negocio(s) a la campaña (total ${updated.businesses.length}).`
          : 'No se agregaron negocios nuevos (ya estaban en la campaña o no coinciden).',
      );
      await queryClient.invalidateQueries({ queryKey: ['campaigns'] });
      await queryClient.invalidateQueries({ queryKey: ['campaign', campaign.id] });
    },
    onError: (error) => {
      setNotice(null);
      setLocalError(getErrorMessage(error));
    },
  });

  function submitFilter() {
    setLocalError(null);
    setNotice(null);
    const filter: Record<string, unknown> = {};
    if (filterStatus) filter.status = filterStatus;
    if (filterCategoryId) filter.categoryId = filterCategoryId;
    if (filterCity.trim()) filter.city = filterCity.trim();
    if (scoreMin.trim()) {
      const parsed = Number(scoreMin);
      if (Number.isFinite(parsed) && parsed >= 0 && parsed <= 100) {
        filter.scoreMin = parsed;
      }
    }
    if (Object.keys(filter).length === 0) {
      setLocalError('Define al menos un criterio de filtro o selecciona negocios manualmente.');
      return;
    }
    mutation.mutate({ filter, applyFilter: true });
  }

  function submitSelected() {
    setLocalError(null);
    setNotice(null);
    if (selected.length === 0) {
      setLocalError('Selecciona al menos un negocio de la lista.');
      return;
    }
    mutation.mutate({ businessIds: selected });
  }

  const pickerItems = (businessesQuery.data?.items ?? []).filter(
    (business) => !existingIds.has(business.id),
  );

  return (
    <DialogContent
      title="Agregar negocios a la campaña"
        description="Puedes aplicar un filtro sobre los prospectos existentes o seleccionarlos manualmente."
        size="lg"
      >
        <div className="space-y-5">
          {localError ? <Alert variant="error">{localError}</Alert> : null}
          {notice ? <Alert variant="success">{notice}</Alert> : null}

          <section className="space-y-3 rounded-xl border border-white/[0.06] p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-sm font-semibold text-ink-200">
                Agregar por filtro
              </h3>
              {savedFilter && Object.keys(savedFilter).length > 0 ? (
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => {
                    setLocalError(null);
                    setNotice(null);
                    mutation.mutate({ applyFilter: true });
                  }}
                  disabled={mutation.isPending}
                >
                  Aplicar filtro guardado
                </Button>
              ) : null}
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="Estado comercial">
                <Select
                  value={filterStatus}
                  onChange={(event) =>
                    setFilterStatus(event.target.value as LeadStatus | '')
                  }
                >
                  <option value="">Cualquiera</option>
                  {LEAD_STATUSES.map((status) => (
                    <option key={status} value={status}>
                      {LEAD_STATUS_LABELS[status]}
                    </option>
                  ))}
                </Select>
              </Field>
              <Field label="Categoría">
                <Select
                  value={filterCategoryId}
                  onChange={(event) => setFilterCategoryId(event.target.value)}
                >
                  <option value="">Cualquiera</option>
                  {(categoriesQuery.data ?? []).map((category) => (
                    <option key={category.id} value={category.id}>
                      {category.name}
                    </option>
                  ))}
                </Select>
              </Field>
              <Field label="Ciudad">
                <Input
                  maxLength={120}
                  value={filterCity}
                  onChange={(event) => setFilterCity(event.target.value)}
                  placeholder="Medellín"
                />
              </Field>
              <Field label="Score mínimo" hint="0 a 100">
                <Input
                  type="number"
                  min={0}
                  max={100}
                  value={scoreMin}
                  onChange={(event) => setScoreMin(event.target.value)}
                />
              </Field>
            </div>
            <Button
              variant="secondary"
              size="sm"
              onClick={submitFilter}
              disabled={mutation.isPending}
            >
              {mutation.isPending && mutation.variables?.applyFilter ? (
                <Spinner />
              ) : null}
              Agregar coincidencias
            </Button>
          </section>

          <section className="space-y-3 rounded-xl border border-white/[0.06] p-4">
            <h3 className="text-sm font-semibold text-ink-200">
              Seleccionar manualmente
            </h3>
            <form
              className="flex gap-2"
              onSubmit={(event) => {
                event.preventDefault();
                setAppliedSearch(search.trim());
              }}
            >
              <div className="relative flex-1">
                <Search
                  aria-hidden="true"
                  className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-ink-500"
                />
                <Input
                  value={search}
                  onChange={(event) => setSearch(event.target.value)}
                  placeholder="Buscar negocio por nombre o dominio"
                  className="pl-9"
                />
              </div>
              <Button type="submit" variant="secondary">
                Buscar
              </Button>
            </form>

            {businessesQuery.isPending ? (
              <p className="text-sm text-ink-400">Cargando negocios…</p>
            ) : businessesQuery.isError ? (
              <Alert variant="error">{getErrorMessage(businessesQuery.error)}</Alert>
            ) : pickerItems.length === 0 ? (
              <p className="text-sm text-ink-400">
                No hay negocios disponibles para agregar con esta búsqueda.
              </p>
            ) : (
              <div className="max-h-64 space-y-2 overflow-y-auto pr-1">
                {pickerItems.map((business) => (
                  <CheckboxField
                    key={business.id}
                    label={business.name}
                    description={`${LEAD_STATUS_LABELS[business.leadStatus]} · ${
                      business.website ?? 'sin sitio web'
                    }`}
                    checked={selected.includes(business.id)}
                    onChange={(event) =>
                      setSelected((current) =>
                        event.target.checked
                          ? [...current, business.id]
                          : current.filter((id) => id !== business.id),
                      )
                    }
                  />
                ))}
              </div>
            )}
            <Button
              size="sm"
              onClick={submitSelected}
              disabled={mutation.isPending || selected.length === 0}
            >
              {mutation.isPending && mutation.variables?.businessIds ? (
                <Spinner />
              ) : null}
              Agregar seleccionados ({selected.length})
            </Button>
          </section>
      </div>
    </DialogContent>
  );
}
