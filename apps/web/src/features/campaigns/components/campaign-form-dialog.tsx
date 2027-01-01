'use client';

import * as React from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  CAMPAIGN_STATUSES,
  CAMPAIGN_STATUS_LABELS,
  LEAD_STATUSES,
  LEAD_STATUS_LABELS,
  type CampaignStatus,
  type LeadStatus,
} from '@smartlead/shared-constants';
import type { CampaignDto, CampaignInput } from '@smartlead/shared-types';
import { Alert, Spinner } from '@/components/ui/states';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { CheckboxField, Field, Input, Select, Textarea } from '@/components/ui/form';
import { getErrorMessage } from '@/services/api';
import { fetchCategories } from '@/services/businesses.service';
import {
  addCampaignBusinesses,
  createCampaign,
  updateCampaign,
} from '@/services/proposals.service';

interface CampaignFormDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  campaign: CampaignDto | null;
  onSaved?: (id: string) => void;
}

interface FormState {
  name: string;
  description: string;
  status: CampaignStatus;
  filterStatus: LeadStatus | '';
  filterCategoryId: string;
  filterCity: string;
  scoreMin: string;
  applyFilter: boolean;
}

function initialState(campaign: CampaignDto | null): FormState {
  const filter = (campaign?.filter ?? {}) as Record<string, unknown>;
  return {
    name: campaign?.name ?? '',
    description: campaign?.description ?? '',
    status: campaign?.status ?? 'DRAFT',
    filterStatus:
      typeof filter.status === 'string' && (LEAD_STATUSES as readonly string[]).includes(filter.status)
        ? (filter.status as LeadStatus)
        : '',
    filterCategoryId: typeof filter.categoryId === 'string' ? filter.categoryId : '',
    filterCity: typeof filter.city === 'string' ? filter.city : '',
    scoreMin: typeof filter.scoreMin === 'number' ? String(filter.scoreMin) : '',
    applyFilter: false,
  };
}

export function CampaignFormDialog(props: CampaignFormDialogProps) {
  const { open, onOpenChange, campaign, onSaved } = props;
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      {open ? (
        <CampaignFormContent
          key={campaign?.id ?? 'new'}
          onOpenChange={onOpenChange}
          campaign={campaign}
          onSaved={onSaved}
        />
      ) : null}
    </Dialog>
  );
}

function CampaignFormContent({
  onOpenChange,
  campaign,
  onSaved,
}: Omit<CampaignFormDialogProps, 'open'>) {
  const queryClient = useQueryClient();
  const [form, setForm] = React.useState<FormState>(() => initialState(campaign));
  const [localError, setLocalError] = React.useState<string | null>(null);

  const categoriesQuery = useQuery({
    queryKey: ['categories'],
    queryFn: ({ signal }) => fetchCategories(false, signal),
  });

  function update<K extends keyof FormState>(key: K, value: FormState[K]) {
    setForm((current) => ({ ...current, [key]: value }));
  }

  const mutation = useMutation({
    mutationFn: async () => {
      const name = form.name.trim();
      if (name.length < 2) {
        throw new Error('El nombre de la campaña debe tener al menos 2 caracteres.');
      }
      const filter: Record<string, string | number> = {};
      if (form.filterStatus) filter.status = form.filterStatus;
      if (form.filterCategoryId) filter.categoryId = form.filterCategoryId;
      if (form.filterCity.trim()) filter.city = form.filterCity.trim();
      if (form.scoreMin.trim()) {
        const parsed = Number(form.scoreMin);
        if (Number.isFinite(parsed) && parsed >= 0 && parsed <= 100) {
          filter.scoreMin = parsed;
        }
      }
      const hasFilter = Object.keys(filter).length > 0;
      const payload: CampaignInput = {
        name,
        description: form.description.trim() || null,
        status: form.status,
        filter: hasFilter ? filter : null,
      };
      if (campaign) {
        return updateCampaign(campaign.id, payload);
      }
      const created = await createCampaign(payload);
      if (hasFilter && form.applyFilter) {
        return addCampaignBusinesses(created.id, { applyFilter: true });
      }
      return created;
    },
    onSuccess: async (saved) => {
      setLocalError(null);
      await queryClient.invalidateQueries({ queryKey: ['campaigns'] });
      await queryClient.invalidateQueries({ queryKey: ['campaign', saved.id] });
      onOpenChange(false);
      onSaved?.(saved.id);
    },
    onError: (error) => setLocalError(getErrorMessage(error)),
  });

  const hasAnyFilter = Boolean(
    form.filterStatus ||
      form.filterCategoryId ||
      form.filterCity.trim() ||
      form.scoreMin.trim(),
  );

  return (
    <DialogContent
      title={campaign ? 'Editar campaña' : 'Nueva campaña'}
        description="Agrupa prospectos por estado comercial o filtros para dar seguimiento. Las campañas no envían mensajes automáticamente."
        size="lg"
      >
        <form
          className="space-y-5"
          onSubmit={(event) => {
            event.preventDefault();
            setLocalError(null);
            mutation.mutate();
          }}
        >
          {localError ? <Alert variant="error">{localError}</Alert> : null}

          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Nombre de la campaña" required className="sm:col-span-2">
              <Input
                required
                minLength={2}
                maxLength={160}
                value={form.name}
                onChange={(event) => update('name', event.target.value)}
                placeholder="Restaurantes con alto potencial — Q1"
              />
            </Field>
            <Field label="Descripción" className="sm:col-span-2">
              <Textarea
                rows={2}
                maxLength={1000}
                value={form.description}
                onChange={(event) => update('description', event.target.value)}
              />
            </Field>
            <Field label="Estado">
              <Select
                value={form.status}
                onChange={(event) => update('status', event.target.value as CampaignStatus)}
              >
                {CAMPAIGN_STATUSES.map((status) => (
                  <option key={status} value={status}>
                    {CAMPAIGN_STATUS_LABELS[status]}
                  </option>
                ))}
              </Select>
            </Field>
          </div>

          <fieldset className="space-y-4 rounded-xl border border-white/[0.06] p-4">
            <legend className="px-1 text-xs font-semibold uppercase tracking-wide text-ink-400">
              Filtro guardado (opcional)
            </legend>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Estado comercial">
                <Select
                  value={form.filterStatus}
                  onChange={(event) =>
                    update('filterStatus', event.target.value as LeadStatus | '')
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
                  value={form.filterCategoryId}
                  onChange={(event) => update('filterCategoryId', event.target.value)}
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
                  value={form.filterCity}
                  onChange={(event) => update('filterCity', event.target.value)}
                  placeholder="Medellín"
                />
              </Field>
              <Field label="Score mínimo" hint="0 a 100">
                <Input
                  type="number"
                  min={0}
                  max={100}
                  value={form.scoreMin}
                  onChange={(event) => update('scoreMin', event.target.value)}
                />
              </Field>
            </div>
            {!campaign ? (
              <CheckboxField
                label="Agregar ahora los prospectos que coinciden con el filtro"
                description="Si lo desactivas, el filtro se guarda para aplicarlo después desde la campaña."
                checked={form.applyFilter}
                disabled={!hasAnyFilter}
                onChange={(event) => update('applyFilter', event.target.checked)}
              />
            ) : (
              <p className="text-xs leading-relaxed text-ink-500">
                Para agregar prospectos según el filtro usa «Agregar negocios» en el
                detalle de la campaña.
              </p>
            )}
          </fieldset>

          <div className="flex justify-end gap-2">
            <Button
              type="button"
              variant="secondary"
              onClick={() => onOpenChange(false)}
              disabled={mutation.isPending}
            >
              Cancelar
            </Button>
            <Button type="submit" disabled={mutation.isPending}>
              {mutation.isPending ? <Spinner /> : null}
              {campaign ? 'Guardar cambios' : 'Crear campaña'}
            </Button>
          </div>
      </form>
    </DialogContent>
  );
}
