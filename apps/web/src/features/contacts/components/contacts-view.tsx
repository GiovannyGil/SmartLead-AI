'use client';

import * as React from 'react';
import Link from 'next/link';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  MessagesSquare,
  Plus,
  RefreshCw,
  Search,
  ShieldBan,
  Trash2,
  UserRoundPen,
  UsersRound,
} from 'lucide-react';
import {
  COMMUNICATION_CHANNELS,
  COMMUNICATION_CHANNEL_LABELS,
  CONTACT_TYPES,
  CONTACT_TYPE_LABELS,
  SUPPRESSION_TYPES,
  VERIFICATION_STATUSES,
  VERIFICATION_STATUS_LABELS,
  type CommunicationChannel,
  type CommunicationDirection,
  type ContactType,
  type SuppressionType,
  type VerificationStatus,
} from '@smartlead/shared-constants';
import type { CommunicationDto, ContactDto, SuppressionDto } from '@smartlead/shared-types';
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
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { CheckboxField, Field, Input, Select, Textarea } from '@/components/ui/form';
import { VerificationBadge } from '@/components/ui/indicators';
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
  checkSuppression,
  createSuppression,
  deleteCommunication,
  deleteContact,
  fetchCommunications,
  fetchContacts,
  fetchSuppressions,
  releaseSuppression,
} from '@/services/contacts.service';
import { ContactFormDialog } from './contact-form-dialog';
import { CommunicationFormDialog } from './communication-form-dialog';

type TabId = 'contactos' | 'comunicaciones' | 'exclusiones';

const PAGE_SIZE = 20;

interface ConfirmRequest {
  title: string;
  description: string;
  confirmLabel: string;
  action: () => Promise<unknown>;
}

export function ContactsView() {
  const { canWrite } = useAuth();
  const queryClient = useQueryClient();
  const [tab, setTab] = React.useState<TabId>('contactos');
  const [actionError, setActionError] = React.useState<string | null>(null);
  const [confirm, setConfirm] = React.useState<ConfirmRequest | null>(null);

  // Contactos
  const [contactQ, setContactQ] = React.useState('');
  const [contactType, setContactType] = React.useState<ContactType | ''>('');
  const [contactVerification, setContactVerification] = React.useState<
    VerificationStatus | ''
  >('');
  const [contactSuppressed, setContactSuppressed] = React.useState<'' | 'true' | 'false'>('');
  const [contactPage, setContactPage] = React.useState(1);
  const [contactDialog, setContactDialog] = React.useState<{
    open: boolean;
    contact: ContactDto | null;
  }>({ open: false, contact: null });

  // Comunicaciones
  const [commQ, setCommQ] = React.useState('');
  const [commChannel, setCommChannel] = React.useState<CommunicationChannel | ''>('');
  const [commDirection, setCommDirection] = React.useState<CommunicationDirection | ''>('');
  const [commPage, setCommPage] = React.useState(1);
  const [commDialog, setCommDialog] = React.useState<{
    open: boolean;
    communication: CommunicationDto | null;
  }>({ open: false, communication: null });

  // Exclusiones
  const [suppressionType, setSuppressionType] = React.useState<SuppressionType | ''>('');
  const [includeReleased, setIncludeReleased] = React.useState(false);
  const [suppressionDialogOpen, setSuppressionDialogOpen] = React.useState(false);
  const [suppressionForm, setSuppressionForm] = React.useState({
    type: 'EMAIL' as SuppressionType,
    value: '',
    reason: '',
    source: '',
  });
  const [suppressionError, setSuppressionError] = React.useState<string | null>(null);

  // Comprobación de exclusión
  const [checkForm, setCheckForm] = React.useState({ email: '', phone: '', domain: '' });
  const [checkResult, setCheckResult] = React.useState<
    { checked: true; match: SuppressionDto | null } | { checked: false } | null
  >(null);
  const [checkError, setCheckError] = React.useState<string | null>(null);

  const contactsQuery = useQuery({
    queryKey: [
      'contacts',
      { contactQ, contactType, contactVerification, contactSuppressed, contactPage },
    ],
    queryFn: ({ signal }) =>
      fetchContacts(
        {
          q: contactQ.trim() || undefined,
          type: contactType || undefined,
          verificationStatus: contactVerification || undefined,
          suppressed: contactSuppressed || undefined,
          page: contactPage,
          pageSize: PAGE_SIZE,
        },
        signal,
      ),
    enabled: tab === 'contactos',
  });

  const communicationsQuery = useQuery({
    queryKey: ['communications', { commQ, commChannel, commDirection, commPage }],
    queryFn: ({ signal }) =>
      fetchCommunications(
        {
          q: commQ.trim() || undefined,
          channel: commChannel || undefined,
          direction: commDirection || undefined,
          page: commPage,
          pageSize: PAGE_SIZE,
        },
        signal,
      ),
    enabled: tab === 'comunicaciones',
  });

  const suppressionsQuery = useQuery({
    queryKey: ['suppressions', { suppressionType, includeReleased }],
    queryFn: ({ signal }) =>
      fetchSuppressions(
        {
          type: suppressionType || undefined,
          includeReleased,
        },
        signal,
      ),
    enabled: tab === 'exclusiones',
  });

  const confirmMutation = useMutation({
    mutationFn: (action: () => Promise<unknown>) => action(),
    onSuccess: async () => {
      setConfirm(null);
      setActionError(null);
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['contacts'] }),
        queryClient.invalidateQueries({ queryKey: ['communications'] }),
        queryClient.invalidateQueries({ queryKey: ['suppressions'] }),
        queryClient.invalidateQueries({ queryKey: ['businesses'] }),
        queryClient.invalidateQueries({ queryKey: ['dashboard'] }),
      ]);
    },
    onError: (error) => setActionError(getErrorMessage(error)),
  });

  const suppressMutation = useMutation({
    mutationFn: () =>
      createSuppression({
        type: suppressionForm.type,
        value: suppressionForm.value.trim(),
        reason: suppressionForm.reason.trim() || undefined,
        source: suppressionForm.source.trim() || undefined,
      }),
    onSuccess: async () => {
      setSuppressionError(null);
      setSuppressionDialogOpen(false);
      setSuppressionForm({ type: 'EMAIL', value: '', reason: '', source: '' });
      await queryClient.invalidateQueries({ queryKey: ['suppressions'] });
      await queryClient.invalidateQueries({ queryKey: ['contacts'] });
      await queryClient.invalidateQueries({ queryKey: ['businesses'] });
    },
    onError: (error) => setSuppressionError(getErrorMessage(error)),
  });

  const checkMutation = useMutation({
    mutationFn: () =>
      checkSuppression({
        email: checkForm.email.trim() || undefined,
        phone: checkForm.phone.trim() || undefined,
        domain: checkForm.domain.trim() || undefined,
      }),
    onSuccess: (match) => {
      setCheckError(null);
      setCheckResult({ checked: true, match });
    },
    onError: (error) => {
      setCheckResult(null);
      setCheckError(getErrorMessage(error));
    },
  });

  function refresh() {
    if (tab === 'contactos') void contactsQuery.refetch();
    if (tab === 'comunicaciones') void communicationsQuery.refetch();
    if (tab === 'exclusiones') void suppressionsQuery.refetch();
  }

  const isFetching =
    contactsQuery.isFetching ||
    communicationsQuery.isFetching ||
    suppressionsQuery.isFetching;

  const tabs = [
    {
      id: 'contactos',
      label: 'Contactos',
      count: contactsQuery.data?.total ?? undefined,
    },
    {
      id: 'comunicaciones',
      label: 'Comunicaciones',
      count: communicationsQuery.data?.total ?? undefined,
    },
    {
      id: 'exclusiones',
      label: 'Exclusiones',
      count: suppressionsQuery.data?.length ?? undefined,
    },
  ];

  return (
    <div className="space-y-6 sm:space-y-7">
      <PageHeader
        title="Contactos y comunicaciones"
        description="Gestiona contactos verificables, registra cada interacción y mantén una lista de exclusión efectiva. Las comunicaciones salientes se bloquean cuando el destino está excluido."
        actions={
          <>
            <Button variant="secondary" onClick={refresh} disabled={isFetching}>
              <RefreshCw aria-hidden="true" className={isFetching ? 'animate-spin' : undefined} />
              Actualizar
            </Button>
            {canWrite && tab === 'contactos' ? (
              <Button onClick={() => setContactDialog({ open: true, contact: null })}>
                <Plus aria-hidden="true" />
                Nuevo contacto
              </Button>
            ) : null}
            {canWrite && tab === 'comunicaciones' ? (
              <Button onClick={() => setCommDialog({ open: true, communication: null })}>
                <Plus aria-hidden="true" />
                Registrar comunicación
              </Button>
            ) : null}
            {canWrite && tab === 'exclusiones' ? (
              <Button
                onClick={() => {
                  setSuppressionError(null);
                  setSuppressionDialogOpen(true);
                }}
              >
                <Plus aria-hidden="true" />
                Nueva exclusión
              </Button>
            ) : null}
          </>
        }
      />

      {actionError && !confirm ? <Alert variant="error">{actionError}</Alert> : null}

      <Tabs
        tabs={tabs}
        active={tab}
        onChange={(id) => setTab(id as TabId)}
        ariaLabel="Secciones de contactos"
      />

      {/* CONTACTOS */}
      {tab === 'contactos' ? (
        <div className="space-y-4">
          <form
            className="grid gap-3 rounded-2xl border border-white/[0.07] bg-surface p-4 shadow-panel sm:grid-cols-2 lg:grid-cols-4"
            onSubmit={(event) => {
              event.preventDefault();
              setContactPage(1);
              void contactsQuery.refetch();
            }}
          >
            <Field label="Buscar">
              <div className="relative">
                <Search
                  aria-hidden="true"
                  className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-ink-500"
                />
                <Input
                  value={contactQ}
                  onChange={(event) => {
                    setContactQ(event.target.value);
                    setContactPage(1);
                  }}
                  placeholder="Nombre, correo, teléfono…"
                  className="pl-9"
                />
              </div>
            </Field>
            <Field label="Tipo">
              <Select
                value={contactType}
                onChange={(event) => {
                  setContactType(event.target.value as ContactType | '');
                  setContactPage(1);
                }}
              >
                <option value="">Todos</option>
                {CONTACT_TYPES.map((type) => (
                  <option key={type} value={type}>
                    {CONTACT_TYPE_LABELS[type]}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="Verificación">
              <Select
                value={contactVerification}
                onChange={(event) => {
                  setContactVerification(event.target.value as VerificationStatus | '');
                  setContactPage(1);
                }}
              >
                <option value="">Todas</option>
                {VERIFICATION_STATUSES.map((status) => (
                  <option key={status} value={status}>
                    {VERIFICATION_STATUS_LABELS[status]}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="Exclusión">
              <Select
                value={contactSuppressed}
                onChange={(event) => {
                  setContactSuppressed(event.target.value as '' | 'true' | 'false');
                  setContactPage(1);
                }}
              >
                <option value="">Sin filtro</option>
                <option value="true">Solo excluidos</option>
                <option value="false">No excluidos</option>
              </Select>
            </Field>
          </form>

          {contactsQuery.isPending ? (
            <LoadingState label="Cargando contactos…" />
          ) : contactsQuery.isError ? (
            <ErrorState
              message={getErrorMessage(contactsQuery.error)}
              onRetry={() => void contactsQuery.refetch()}
            />
          ) : contactsQuery.data.items.length === 0 ? (
            <EmptyState
              icon={UsersRound}
              title="Sin contactos"
              description="Agrega contactos a tus prospectos o ajusta los filtros de búsqueda."
              action={
                canWrite ? (
                  <Button onClick={() => setContactDialog({ open: true, contact: null })}>
                    <Plus aria-hidden="true" />
                    Nuevo contacto
                  </Button>
                ) : undefined
              }
            />
          ) : (
            <div className="overflow-x-auto rounded-2xl border border-white/[0.07] bg-surface shadow-panel">
              <table className="w-full min-w-[900px] text-left text-sm">
                <caption className="sr-only">Lista de contactos comerciales</caption>
                <thead className="border-b border-white/[0.07] text-xs uppercase tracking-wide text-ink-500">
                  <tr>
                    <th scope="col" className="px-4 py-3 font-medium">Contacto</th>
                    <th scope="col" className="px-4 py-3 font-medium">Negocio</th>
                    <th scope="col" className="px-4 py-3 font-medium">Datos</th>
                    <th scope="col" className="px-4 py-3 font-medium">Tipo</th>
                    <th scope="col" className="px-4 py-3 font-medium">Verificación</th>
                    <th scope="col" className="px-4 py-3 font-medium">Estado</th>
                    <th scope="col" className="px-4 py-3 font-medium text-right">Acciones</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/[0.05]">
                  {contactsQuery.data.items.map((contact) => (
                    <tr key={contact.id} className="hover:bg-white/[0.02]">
                      <td className="px-4 py-3">
                        <p className="font-medium text-ink-100">
                          {contact.name ?? 'Sin nombre'}
                          {contact.isPrimary ? (
                            <Badge variant="signal" className="ml-2">Principal</Badge>
                          ) : null}
                        </p>
                        <p className="text-xs text-ink-500">{contact.role ?? '—'}</p>
                      </td>
                      <td className="px-4 py-3">
                        {contact.business ? (
                          <Link
                            href={`/prospectos/${contact.business.id}`}
                            className="text-ink-200 hover:text-signal-400"
                          >
                            {contact.business.name}
                          </Link>
                        ) : (
                          <span className="text-ink-500">—</span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-xs text-ink-300">
                        {contact.email ? <p>{contact.email}</p> : null}
                        {contact.phone ? <p>{contact.phone}</p> : null}
                        {!contact.email && !contact.phone ? '—' : null}
                      </td>
                      <td className="px-4 py-3 text-xs text-ink-400">
                        {CONTACT_TYPE_LABELS[contact.type] ?? contact.type}
                      </td>
                      <td className="px-4 py-3">
                        <VerificationBadge status={contact.verificationStatus} />
                      </td>
                      <td className="px-4 py-3">
                        {contact.suppressed ? (
                          <Badge variant="danger">Excluido</Badge>
                        ) : (
                          <Badge variant="signal">Contactable</Badge>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        {canWrite ? (
                          <div className="flex justify-end gap-1">
                            <Button
                              variant="ghost"
                              size="icon"
                              aria-label="Editar contacto"
                              onClick={() => setContactDialog({ open: true, contact })}
                            >
                              <UserRoundPen aria-hidden="true" />
                            </Button>
                            <Button
                              variant="ghost"
                              size="icon"
                              aria-label="Eliminar contacto"
                              onClick={() =>
                                setConfirm({
                                  title: 'Eliminar contacto',
                                  description: `Se eliminará el contacto ${
                                    contact.name ?? contact.email ?? 'seleccionado'
                                  }.`,
                                  confirmLabel: 'Eliminar contacto',
                                  action: () => deleteContact(contact.id),
                                })
                              }
                            >
                              <Trash2 aria-hidden="true" />
                            </Button>
                          </div>
                        ) : null}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {contactsQuery.data && contactsQuery.data.totalPages > 1 ? (
            <nav
              aria-label="Paginación de contactos"
              className="flex items-center justify-between gap-3"
            >
              <Button
                variant="secondary"
                size="sm"
                onClick={() => setContactPage((page) => Math.max(1, page - 1))}
                disabled={contactPage <= 1}
              >
                Anterior
              </Button>
              <span className="text-xs text-ink-400">
                Página {contactsQuery.data.page} de {contactsQuery.data.totalPages} ·{' '}
                {contactsQuery.data.total} contacto(s)
              </span>
              <Button
                variant="secondary"
                size="sm"
                onClick={() =>
                  setContactPage((page) =>
                    Math.min(contactsQuery.data.totalPages, page + 1),
                  )
                }
                disabled={contactPage >= contactsQuery.data.totalPages}
              >
                Siguiente
              </Button>
            </nav>
          ) : null}
        </div>
      ) : null}

      {/* COMUNICACIONES */}
      {tab === 'comunicaciones' ? (
        <div className="space-y-4">
          <form
            className="grid gap-3 rounded-2xl border border-white/[0.07] bg-surface p-4 shadow-panel sm:grid-cols-2 lg:grid-cols-4"
            onSubmit={(event) => {
              event.preventDefault();
              setCommPage(1);
              void communicationsQuery.refetch();
            }}
          >
            <Field label="Buscar">
              <div className="relative">
                <Search
                  aria-hidden="true"
                  className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-ink-500"
                />
                <Input
                  value={commQ}
                  onChange={(event) => {
                    setCommQ(event.target.value);
                    setCommPage(1);
                  }}
                  placeholder="Asunto, contenido, resultado…"
                  className="pl-9"
                />
              </div>
            </Field>
            <Field label="Canal">
              <Select
                value={commChannel}
                onChange={(event) => {
                  setCommChannel(event.target.value as CommunicationChannel | '');
                  setCommPage(1);
                }}
              >
                <option value="">Todos</option>
                {COMMUNICATION_CHANNELS.map((channel) => (
                  <option key={channel} value={channel}>
                    {COMMUNICATION_CHANNEL_LABELS[channel]}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="Dirección">
              <Select
                value={commDirection}
                onChange={(event) => {
                  setCommDirection(event.target.value as CommunicationDirection | '');
                  setCommPage(1);
                }}
              >
                <option value="">Todas</option>
                <option value="OUTBOUND">Salientes</option>
                <option value="INBOUND">Entrantes</option>
              </Select>
            </Field>
          </form>

          {communicationsQuery.isPending ? (
            <LoadingState label="Cargando comunicaciones…" />
          ) : communicationsQuery.isError ? (
            <ErrorState
              message={getErrorMessage(communicationsQuery.error)}
              onRetry={() => void communicationsQuery.refetch()}
            />
          ) : communicationsQuery.data.items.length === 0 ? (
            <EmptyState
              icon={MessagesSquare}
              title="Sin comunicaciones"
              description="Registra llamadas, correos, mensajes o reuniones para mantener la trazabilidad comercial."
              action={
                canWrite ? (
                  <Button
                    onClick={() => setCommDialog({ open: true, communication: null })}
                  >
                    <Plus aria-hidden="true" />
                    Registrar comunicación
                  </Button>
                ) : undefined
              }
            />
          ) : (
            <ul className="space-y-3">
              {communicationsQuery.data.items.map((communication) => (
                <li
                  key={communication.id}
                  className="rounded-2xl border border-white/[0.07] bg-surface p-4 shadow-panel sm:p-5"
                >
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                    <div className="min-w-0">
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
                        {communication.business ? (
                          <Link
                            href={`/prospectos/${communication.business.id}`}
                            className="text-sm font-medium text-ink-100 hover:text-signal-400"
                          >
                            {communication.business.name}
                          </Link>
                        ) : null}
                        {communication.contact ? (
                          <span className="text-xs text-ink-400">
                            ·{' '}
                            {communication.contact.name ??
                              communication.contact.email ??
                              communication.contact.phone}
                          </span>
                        ) : null}
                      </div>
                      {communication.subject ? (
                        <p className="mt-2 text-sm font-medium text-ink-100">
                          {communication.subject}
                        </p>
                      ) : null}
                      {communication.content ? (
                        <p className="mt-1 line-clamp-3 whitespace-pre-line text-sm leading-relaxed text-ink-300">
                          {communication.content}
                        </p>
                      ) : null}
                      <p className="mt-2 text-xs text-ink-500">
                        {formatDateTime(communication.occurredAt)}
                        {communication.outcome ? ` · Resultado: ${communication.outcome}` : ''}
                      </p>
                    </div>
                    {canWrite ? (
                      <div className="flex shrink-0 gap-1">
                        <Button
                          variant="ghost"
                          size="icon"
                          aria-label="Editar comunicación"
                          onClick={() =>
                            setCommDialog({ open: true, communication })
                          }
                        >
                          <UserRoundPen aria-hidden="true" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          aria-label="Eliminar comunicación"
                          onClick={() =>
                            setConfirm({
                              title: 'Eliminar comunicación',
                              description:
                                'Se eliminará el registro de la comunicación y su historial de cambios.',
                              confirmLabel: 'Eliminar comunicación',
                              action: () => deleteCommunication(communication.id),
                            })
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

          {communicationsQuery.data && communicationsQuery.data.totalPages > 1 ? (
            <nav
              aria-label="Paginación de comunicaciones"
              className="flex items-center justify-between gap-3"
            >
              <Button
                variant="secondary"
                size="sm"
                onClick={() => setCommPage((page) => Math.max(1, page - 1))}
                disabled={commPage <= 1}
              >
                Anterior
              </Button>
              <span className="text-xs text-ink-400">
                Página {communicationsQuery.data.page} de{' '}
                {communicationsQuery.data.totalPages} ·{' '}
                {communicationsQuery.data.total} comunicación(es)
              </span>
              <Button
                variant="secondary"
                size="sm"
                onClick={() =>
                  setCommPage((page) =>
                    Math.min(communicationsQuery.data.totalPages, page + 1),
                  )
                }
                disabled={commPage >= communicationsQuery.data.totalPages}
              >
                Siguiente
              </Button>
            </nav>
          ) : null}
        </div>
      ) : null}

      {/* EXCLUSIONES */}
      {tab === 'exclusiones' ? (
        <div className="grid gap-5 xl:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
          <div className="space-y-4">
            <div className="flex flex-wrap items-end gap-3 rounded-2xl border border-white/[0.07] bg-surface p-4 shadow-panel">
              <Field label="Tipo de exclusión" className="w-48">
                <Select
                  value={suppressionType}
                  onChange={(event) =>
                    setSuppressionType(event.target.value as SuppressionType | '')
                  }
                >
                  <option value="">Todos</option>
                  {SUPPRESSION_TYPES.map((type) => (
                    <option key={type} value={type}>
                      {type}
                    </option>
                  ))}
                </Select>
              </Field>
              <CheckboxField
                label="Incluir liberadas"
                checked={includeReleased}
                onChange={(event) => setIncludeReleased(event.target.checked)}
                className="flex-1"
              />
            </div>

            {suppressionsQuery.isPending ? (
              <LoadingState label="Cargando exclusiones…" />
            ) : suppressionsQuery.isError ? (
              <ErrorState
                message={getErrorMessage(suppressionsQuery.error)}
                onRetry={() => void suppressionsQuery.refetch()}
              />
            ) : suppressionsQuery.data.length === 0 ? (
              <EmptyState
                icon={ShieldBan}
                title="Lista de exclusión vacía"
                description="Agrega correos, dominios, teléfonos o negocios que no deben recibir comunicaciones. Las bajas solicitadas por prospectos deben registrarse aquí."
              />
            ) : (
              <ul className="space-y-2.5">
                {suppressionsQuery.data.map((suppression) => (
                  <li
                    key={suppression.id}
                    className="rounded-xl border border-white/[0.06] bg-surface p-4 shadow-panel"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <Badge variant="neutral">{suppression.type}</Badge>
                          <span className="break-all text-sm font-medium text-ink-100">
                            {suppression.value}
                          </span>
                          <Badge variant={suppression.isActive ? 'danger' : 'neutral'}>
                            {suppression.isActive ? 'Activa' : 'Liberada'}
                          </Badge>
                        </div>
                        {suppression.reason ? (
                          <p className="mt-1.5 text-xs leading-relaxed text-ink-400">
                            Motivo: {suppression.reason}
                          </p>
                        ) : null}
                        {suppression.source ? (
                          <p className="mt-0.5 text-xs text-ink-500">
                            Origen: {suppression.source}
                          </p>
                        ) : null}
                        <p className="mt-1 text-[11px] text-ink-500">
                          Creada el {formatDateTime(suppression.createdAt)}
                          {suppression.releasedAt
                            ? ` · liberada el ${formatDateTime(suppression.releasedAt)}`
                            : ''}
                        </p>
                      </div>
                      {canWrite && suppression.isActive ? (
                        <Button
                          variant="secondary"
                          size="sm"
                          onClick={() =>
                            setConfirm({
                              title: 'Liberar exclusión',
                              description: `Se reactivará el contacto con ${suppression.value}. Asegúrate de contar con una base legal o solicitud expresa del titular.`,
                              confirmLabel: 'Liberar exclusión',
                              action: () => releaseSuppression(suppression.id),
                            })
                          }
                        >
                          Liberar
                        </Button>
                      ) : null}
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <Card>
            <CardHeader>
              <CardTitle>Comprobar exclusión</CardTitle>
              <CardDescription>
                Verifica si un correo, dominio o teléfono está bloqueado antes de
                contactar. La comprobación también ocurre automáticamente al registrar
                comunicaciones salientes.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <form
                className="space-y-3"
                onSubmit={(event) => {
                  event.preventDefault();
                  setCheckError(null);
                  if (!checkForm.email.trim() && !checkForm.phone.trim() && !checkForm.domain.trim()) {
                    setCheckError('Ingresa al menos correo, teléfono o dominio.');
                    return;
                  }
                  checkMutation.mutate();
                }}
              >
                <Field label="Correo electrónico">
                  <Input
                    type="email"
                    value={checkForm.email}
                    onChange={(event) =>
                      setCheckForm((current) => ({ ...current, email: event.target.value }))
                    }
                    placeholder="persona@empresa.co"
                  />
                </Field>
                <Field label="Dominio">
                  <Input
                    value={checkForm.domain}
                    onChange={(event) =>
                      setCheckForm((current) => ({ ...current, domain: event.target.value }))
                    }
                    placeholder="empresa.co"
                  />
                </Field>
                <Field label="Teléfono">
                  <Input
                    value={checkForm.phone}
                    onChange={(event) =>
                      setCheckForm((current) => ({ ...current, phone: event.target.value }))
                    }
                    placeholder="+57 300 000 0000"
                  />
                </Field>
                {checkError ? <Alert variant="error">{checkError}</Alert> : null}
                {checkResult?.checked ? (
                  checkResult.match ? (
                    <Alert variant="error">
                      Bloqueado por exclusión tipo {checkResult.match.type} (
                      {checkResult.match.value}).
                      {checkResult.match.reason
                        ? ` Motivo: ${checkResult.match.reason}`
                        : ''}
                    </Alert>
                  ) : (
                    <Alert variant="success">
                      Sin coincidencias activas: el destino no está excluido.
                    </Alert>
                  )
                ) : null}
                <Button type="submit" disabled={checkMutation.isPending}>
                  {checkMutation.isPending ? <Spinner /> : null}
                  Comprobar
                </Button>
              </form>
            </CardContent>
          </Card>
        </div>
      ) : null}

      <ContactFormDialog
        open={contactDialog.open}
        onOpenChange={(open) =>
          setContactDialog({ open, contact: open ? contactDialog.contact : null })
        }
        contact={contactDialog.contact}
      />
      <CommunicationFormDialog
        open={commDialog.open}
        onOpenChange={(open) =>
          setCommDialog({ open, communication: open ? commDialog.communication : null })
        }
        communication={commDialog.communication}
      />

      <Dialog open={suppressionDialogOpen} onOpenChange={setSuppressionDialogOpen}>
        <DialogContent
          title="Nueva exclusión"
          description="Registra un destino que no debe recibir comunicaciones. Se normaliza para comparar correos, dominios y teléfonos correctamente."
          size="sm"
        >
          <form
            className="space-y-4"
            onSubmit={(event) => {
              event.preventDefault();
              setSuppressionError(null);
              if (suppressionForm.value.trim().length < 2) {
                setSuppressionError('Ingresa un valor válido para excluir.');
                return;
              }
              suppressMutation.mutate();
            }}
          >
            {suppressionError ? <Alert variant="error">{suppressionError}</Alert> : null}
            <Field label="Tipo" required>
              <Select
                value={suppressionForm.type}
                onChange={(event) =>
                  setSuppressionForm((current) => ({
                    ...current,
                    type: event.target.value as SuppressionType,
                  }))
                }
              >
                {SUPPRESSION_TYPES.map((type) => (
                  <option key={type} value={type}>
                    {type}
                  </option>
                ))}
              </Select>
            </Field>
            <Field
              label="Valor"
              required
              hint="Correo, dominio, teléfono o identificador según el tipo."
            >
              <Input
                required
                minLength={2}
                maxLength={254}
                value={suppressionForm.value}
                onChange={(event) =>
                  setSuppressionForm((current) => ({
                    ...current,
                    value: event.target.value,
                  }))
                }
              />
            </Field>
            <Field label="Motivo">
              <Textarea
                rows={2}
                maxLength={500}
                value={suppressionForm.reason}
                onChange={(event) =>
                  setSuppressionForm((current) => ({
                    ...current,
                    reason: event.target.value,
                  }))
                }
                placeholder="Solicitud de baja, queja, obligación legal…"
              />
            </Field>
            <Field label="Origen">
              <Input
                maxLength={200}
                value={suppressionForm.source}
                onChange={(event) =>
                  setSuppressionForm((current) => ({
                    ...current,
                    source: event.target.value,
                  }))
                }
                placeholder="Solicitud del titular, interna…"
              />
            </Field>
            <div className="flex justify-end gap-2">
              <Button
                type="button"
                variant="secondary"
                onClick={() => setSuppressionDialogOpen(false)}
                disabled={suppressMutation.isPending}
              >
                Cancelar
              </Button>
              <Button type="submit" disabled={suppressMutation.isPending}>
                {suppressMutation.isPending ? <Spinner /> : null}
                Registrar exclusión
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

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
