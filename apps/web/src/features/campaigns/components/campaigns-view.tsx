'use client';

import * as React from 'react';
import Link from 'next/link';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Megaphone,
  Pencil,
  Plus,
  RefreshCw,
  Trash2,
  UserPlus,
  X,
} from 'lucide-react';
import {
  CAMPAIGN_STATUSES,
  CAMPAIGN_STATUS_LABELS,
  LEAD_STATUS_LABELS,
  type CampaignStatus,
  type LeadStatus,
} from '@smartlead/shared-constants';
import type { CampaignDto } from '@smartlead/shared-types';
import { PageHeader } from '@/components/layout/page-header';
import { Button } from '@/components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { Field, Select } from '@/components/ui/form';
import {
  CampaignStatusBadge,
  LeadStatusBadge,
  ScoreBadge,
} from '@/components/ui/indicators';
import {
  Alert,
  EmptyState,
  ErrorState,
  LoadingState,
} from '@/components/ui/states';
import { useAuth } from '@/features/auth/auth-gate';
import { formatDateTime } from '@/lib/format';
import { getErrorMessage } from '@/services/api';
import {
  deleteCampaign,
  fetchCampaign,
  fetchCampaigns,
  removeCampaignBusiness,
  updateCampaign,
} from '@/services/proposals.service';
import { AddBusinessesDialog } from './add-businesses-dialog';
import { CampaignFormDialog } from './campaign-form-dialog';

export function CampaignsView() {
  const { canWrite } = useAuth();
  const queryClient = useQueryClient();
  const [selectedId, setSelectedId] = React.useState<string | null>(null);
  const [formOpen, setFormOpen] = React.useState(false);
  const [editing, setEditing] = React.useState<CampaignDto | null>(null);
  const [addOpen, setAddOpen] = React.useState(false);
  const [confirmDelete, setConfirmDelete] = React.useState(false);
  const [actionError, setActionError] = React.useState<string | null>(null);
  const [removeTarget, setRemoveTarget] = React.useState<{
    id: string;
    name: string;
  } | null>(null);

  const campaignsQuery = useQuery({
    queryKey: ['campaigns'],
    queryFn: ({ signal }) => fetchCampaigns(signal),
  });

  const campaigns = campaignsQuery.data ?? [];
  const activeSelectedId =
    selectedId && campaigns.some((campaign) => campaign.id === selectedId)
      ? selectedId
      : (campaigns[0]?.id ?? null);

  const campaignDetailQuery = useQuery({
    queryKey: ['campaign', activeSelectedId],
    queryFn: ({ signal }) => fetchCampaign(activeSelectedId as string, signal),
    enabled: Boolean(activeSelectedId),
  });

  const statusMutation = useMutation({
    mutationFn: (status: CampaignStatus) => {
      if (!activeSelectedId) throw new Error('Campaña no seleccionada.');
      return updateCampaign(activeSelectedId, { status });
    },
    onSuccess: async () => {
      setActionError(null);
      await queryClient.invalidateQueries({ queryKey: ['campaigns'] });
      await queryClient.invalidateQueries({ queryKey: ['campaign', activeSelectedId] });
    },
    onError: (error) => setActionError(getErrorMessage(error)),
  });

  const removeBusinessMutation = useMutation({
    mutationFn: (businessId: string) => {
      if (!activeSelectedId) throw new Error('Campaña no seleccionada.');
      return removeCampaignBusiness(activeSelectedId, businessId);
    },
    onSuccess: async () => {
      setRemoveTarget(null);
      setActionError(null);
      await queryClient.invalidateQueries({ queryKey: ['campaigns'] });
      await queryClient.invalidateQueries({ queryKey: ['campaign', activeSelectedId] });
    },
    onError: (error) => setActionError(getErrorMessage(error)),
  });

  const deleteMutation = useMutation({
    mutationFn: () => {
      if (!activeSelectedId) throw new Error('Campaña no seleccionada.');
      return deleteCampaign(activeSelectedId);
    },
    onSuccess: async () => {
      setConfirmDelete(false);
      setActionError(null);
      setSelectedId(null);
      await queryClient.invalidateQueries({ queryKey: ['campaigns'] });
    },
    onError: (error) => setActionError(getErrorMessage(error)),
  });

  const detail = campaignDetailQuery.data;

  return (
    <div className="space-y-6 sm:space-y-7">
      <PageHeader
        title="Campañas"
        description="Organiza prospectos en campañas comerciales, sigue su avance por estado y añade negocios por filtro o selección manual. El contacto se realiza siempre de forma humana y respetando exclusiones."
        actions={
          <>
            <Button
              variant="secondary"
              onClick={() => void campaignsQuery.refetch()}
              disabled={campaignsQuery.isFetching}
            >
              <RefreshCw
                aria-hidden="true"
                className={campaignsQuery.isFetching ? 'animate-spin' : undefined}
              />
              Actualizar
            </Button>
            {canWrite ? (
              <Button
                onClick={() => {
                  setEditing(null);
                  setFormOpen(true);
                }}
              >
                <Plus aria-hidden="true" />
                Nueva campaña
              </Button>
            ) : null}
          </>
        }
      />

      {campaignsQuery.isPending ? (
        <LoadingState label="Cargando campañas…" />
      ) : campaignsQuery.isError ? (
        <ErrorState
          message={getErrorMessage(campaignsQuery.error)}
          onRetry={() => void campaignsQuery.refetch()}
        />
      ) : campaigns.length === 0 ? (
        <EmptyState
          icon={Megaphone}
          title="Aún no hay campañas"
          description="Crea una campaña para agrupar prospectos con alto potencial o un filtro comercial y medir su avance."
          action={
            canWrite ? (
              <Button
                onClick={() => {
                  setEditing(null);
                  setFormOpen(true);
                }}
              >
                <Plus aria-hidden="true" />
                Crear campaña
              </Button>
            ) : undefined
          }
        />
      ) : (
        <>
          <section aria-label="Listado de campañas" className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {campaigns.map((campaign) => {
              const selected = campaign.id === activeSelectedId;
              return (
                <button
                  key={campaign.id}
                  type="button"
                  aria-pressed={selected}
                  onClick={() => {
                    setSelectedId(campaign.id);
                    setActionError(null);
                  }}
                  className={`rounded-2xl border p-4 text-left shadow-panel transition-colors sm:p-5 ${
                    selected
                      ? 'border-signal-500/40 bg-navy-900/60'
                      : 'border-white/[0.07] bg-surface hover:border-white/15'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <h2 className="text-base font-semibold tracking-tight text-ink-100">
                      {campaign.name}
                    </h2>
                    <CampaignStatusBadge status={campaign.status} />
                  </div>
                  {campaign.description ? (
                    <p className="mt-1.5 line-clamp-2 text-sm leading-relaxed text-ink-400">
                      {campaign.description}
                    </p>
                  ) : null}
                  <dl className="mt-4 grid grid-cols-3 gap-2 text-center">
                    <div className="rounded-lg bg-white/[0.03] py-2">
                      <dt className="text-[10px] uppercase tracking-wide text-ink-500">
                        Prospectos
                      </dt>
                      <dd className="text-base font-semibold tabular-nums text-ink-100">
                        {campaign.statistics.total}
                      </dd>
                    </div>
                    <div className="rounded-lg bg-white/[0.03] py-2">
                      <dt className="text-[10px] uppercase tracking-wide text-ink-500">
                        Contactados
                      </dt>
                      <dd className="text-base font-semibold tabular-nums text-ink-100">
                        {campaign.statistics.contacted}
                      </dd>
                    </div>
                    <div className="rounded-lg bg-white/[0.03] py-2">
                      <dt className="text-[10px] uppercase tracking-wide text-ink-500">
                        Clientes
                      </dt>
                      <dd className="text-base font-semibold tabular-nums text-ink-100">
                        {campaign.statistics.customers}
                      </dd>
                    </div>
                  </dl>
                  <p className="mt-3 text-[11px] text-ink-500">
                    Actualizada el {formatDateTime(campaign.updatedAt)}
                  </p>
                </button>
              );
            })}
          </section>

          {activeSelectedId ? (
            campaignDetailQuery.isPending ? (
              <LoadingState label="Cargando detalle de la campaña…" />
            ) : campaignDetailQuery.isError ? (
              <ErrorState
                message={getErrorMessage(campaignDetailQuery.error)}
                onRetry={() => void campaignDetailQuery.refetch()}
              />
            ) : detail ? (
              <section
                aria-label={`Detalle de la campaña ${detail.name}`}
                className="space-y-5"
              >
                <div className="rounded-2xl border border-white/[0.07] bg-surface p-4 shadow-panel sm:p-5">
                  <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <h2 className="text-lg font-semibold tracking-tight text-ink-100">
                          {detail.name}
                        </h2>
                        <CampaignStatusBadge status={detail.status} />
                      </div>
                      {detail.description ? (
                        <p className="mt-1 text-sm leading-relaxed text-ink-400">
                          {detail.description}
                        </p>
                      ) : null}
                      <p className="mt-2 text-xs text-ink-500">
                        Creada el {formatDateTime(detail.createdAt)} · actualizada el{' '}
                        {formatDateTime(detail.updatedAt)}
                      </p>
                    </div>
                    {canWrite ? (
                      <div className="flex flex-wrap items-end gap-2">
                        <Field label="Estado de la campaña" className="w-44">
                          <Select
                            value={detail.status}
                            onChange={(event) =>
                              statusMutation.mutate(event.target.value as CampaignStatus)
                            }
                            disabled={statusMutation.isPending}
                          >
                            {CAMPAIGN_STATUSES.map((status) => (
                              <option key={status} value={status}>
                                {CAMPAIGN_STATUS_LABELS[status]}
                              </option>
                            ))}
                          </Select>
                        </Field>
                        <Button
                          variant="secondary"
                          size="sm"
                          onClick={() => {
                            setEditing(detail);
                            setFormOpen(true);
                          }}
                        >
                          <Pencil aria-hidden="true" />
                          Editar
                        </Button>
                        <Button
                          variant="danger"
                          size="sm"
                          onClick={() => {
                            setActionError(null);
                            setConfirmDelete(true);
                          }}
                        >
                          <Trash2 aria-hidden="true" />
                          Eliminar
                        </Button>
                      </div>
                    ) : null}
                  </div>

                  {actionError ? (
                    <Alert variant="error" className="mt-4">
                      {actionError}
                    </Alert>
                  ) : null}

                  <div className="mt-5 grid gap-3 sm:grid-cols-3 lg:grid-cols-6">
                    {[
                      { label: 'Prospectos', value: detail.statistics.total },
                      { label: 'Contactados', value: detail.statistics.contacted },
                      { label: 'Respondieron', value: detail.statistics.responded },
                      { label: 'Propuestas', value: detail.statistics.proposals },
                      { label: 'Clientes', value: detail.statistics.customers },
                      {
                        label: 'Estados activos',
                        value: Object.values(detail.statistics.byLeadStatus).filter(
                          (count) => count > 0,
                        ).length,
                      },
                    ].map((stat) => (
                      <div
                        key={stat.label}
                        className="rounded-xl border border-white/[0.06] bg-white/[0.02] px-3 py-3"
                      >
                        <p className="text-[11px] uppercase tracking-wide text-ink-500">
                          {stat.label}
                        </p>
                        <p className="mt-1 text-xl font-semibold tabular-nums text-ink-100">
                          {stat.value}
                        </p>
                      </div>
                    ))}
                  </div>

                  {Object.keys(detail.statistics.byLeadStatus).length > 0 ? (
                    <div className="mt-4">
                      <p className="text-xs text-ink-500">Distribución por estado comercial</p>
                      <ul className="mt-2 flex flex-wrap gap-1.5">
                        {Object.entries(detail.statistics.byLeadStatus)
                          .filter(([, count]) => count > 0)
                          .map(([status, count]) => (
                            <li
                              key={status}
                              className="rounded-md border border-white/[0.06] bg-white/[0.03] px-2 py-0.5 text-[11px] text-ink-300"
                            >
                              {LEAD_STATUS_LABELS[status as LeadStatus] ?? status}:{' '}
                              <span className="tabular-nums text-ink-100">{count}</span>
                            </li>
                          ))}
                      </ul>
                    </div>
                  ) : null}
                </div>

                <Card>
                  <CardHeader className="flex-row items-start justify-between gap-3">
                    <div>
                      <CardTitle>Negocios en la campaña</CardTitle>
                      <CardDescription>
                        {detail.businesses.length} negocio(s) vinculado(s).
                      </CardDescription>
                    </div>
                    {canWrite ? (
                      <Button size="sm" onClick={() => setAddOpen(true)}>
                        <UserPlus aria-hidden="true" />
                        Agregar negocios
                      </Button>
                    ) : null}
                  </CardHeader>
                  <CardContent>
                    {detail.businesses.length === 0 ? (
                      <EmptyState
                        icon={Megaphone}
                        title="Campaña sin negocios"
                        description="Agrega prospectos por filtro comercial o selección manual."
                        action={
                          canWrite ? (
                            <Button onClick={() => setAddOpen(true)}>
                              <UserPlus aria-hidden="true" />
                              Agregar negocios
                            </Button>
                          ) : undefined
                        }
                      />
                    ) : (
                      <ul className="space-y-2.5">
                        {detail.businesses.map((item) => (
                          <li
                            key={item.businessId}
                            className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-white/[0.06] bg-white/[0.02] p-3.5"
                          >
                            <div className="min-w-0">
                              <Link
                                href={`/prospectos/${item.business.id}`}
                                className="text-sm font-medium text-ink-100 hover:text-signal-400"
                              >
                                {item.business.name}
                              </Link>
                              <p className="mt-0.5 text-xs text-ink-500">
                                Agregado el {formatDateTime(item.addedAt)}
                                {item.business.category
                                  ? ` · ${item.business.category.name}`
                                  : ''}
                              </p>
                            </div>
                            <div className="flex items-center gap-2">
                              <LeadStatusBadge status={item.business.leadStatus} />
                              <ScoreBadge score={item.business.currentScore?.score} />
                              {canWrite ? (
                                <Button
                                  variant="ghost"
                                  size="icon"
                                  aria-label={`Quitar ${item.business.name} de la campaña`}
                                  onClick={() =>
                                    setRemoveTarget({
                                      id: item.businessId,
                                      name: item.business.name,
                                    })
                                  }
                                >
                                  <X aria-hidden="true" />
                                </Button>
                              ) : null}
                            </div>
                          </li>
                        ))}
                      </ul>
                    )}
                  </CardContent>
                </Card>
              </section>
            ) : null
          ) : (
            <div className="rounded-xl border border-dashed border-white/[0.09] px-4 py-8 text-center text-sm text-ink-400">
              Selecciona una campaña para ver su detalle y estadísticas.
            </div>
          )}
        </>
      )}

      <CampaignFormDialog
        open={formOpen}
        onOpenChange={(open) => {
          setFormOpen(open);
          if (!open) setEditing(null);
        }}
        campaign={editing}
        onSaved={(id) => setSelectedId(id)}
      />

      {detail && canWrite ? (
        <AddBusinessesDialog
          open={addOpen}
          onOpenChange={setAddOpen}
          campaign={detail}
        />
      ) : null}

      <ConfirmDialog
        open={confirmDelete}
        onOpenChange={(open) => {
          setConfirmDelete(open);
          if (!open) setActionError(null);
        }}
        title="Eliminar campaña"
        description={`Se eliminará la campaña "${detail?.name ?? ''}". Los prospectos y su historial comercial no se eliminan.`}
        confirmLabel="Eliminar campaña"
        isPending={deleteMutation.isPending}
        error={confirmDelete ? actionError : null}
        onConfirm={() => deleteMutation.mutate()}
      />

      <ConfirmDialog
        open={Boolean(removeTarget)}
        onOpenChange={(open) => {
          if (!open) {
            setRemoveTarget(null);
            setActionError(null);
          }
        }}
        title="Quitar negocio de la campaña"
        description={`Se quitará "${removeTarget?.name ?? ''}" de esta campaña. El prospecto y su historial se conservan.`}
        confirmLabel="Quitar de la campaña"
        isPending={removeBusinessMutation.isPending}
        error={removeTarget ? actionError : null}
        onConfirm={() => {
          if (removeTarget) removeBusinessMutation.mutate(removeTarget.id);
        }}
      />
    </div>
  );
}
