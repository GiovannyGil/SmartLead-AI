'use client';

import * as React from 'react';
import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import { FileText, Plus, RefreshCw, Search } from 'lucide-react';
import {
  PROPOSAL_STATUSES,
  PROPOSAL_STATUS_LABELS,
  type ProposalStatus,
} from '@smartlead/shared-constants';
import { PageHeader } from '@/components/layout/page-header';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Field, Input, Select } from '@/components/ui/form';
import { ProposalStatusBadge } from '@/components/ui/indicators';
import {
  EmptyState,
  ErrorState,
  LoadingState,
} from '@/components/ui/states';
import { useAuth } from '@/features/auth/auth-gate';
import { formatDateTime } from '@/lib/format';
import { getErrorMessage } from '@/services/api';
import { fetchProposals } from '@/services/proposals.service';
import { ProposalDialog } from './proposal-dialog';
import { ProposalGenerateDialog } from './proposal-generate-dialog';

const PAGE_SIZE = 20;

export function ProposalsView() {
  const { canWrite } = useAuth();
  const [q, setQ] = React.useState('');
  const [appliedQ, setAppliedQ] = React.useState('');
  const [status, setStatus] = React.useState<ProposalStatus | ''>('');
  const [page, setPage] = React.useState(1);
  const [generateOpen, setGenerateOpen] = React.useState(false);
  const [proposalId, setProposalId] = React.useState<string | null>(null);

  const query = useQuery({
    queryKey: ['proposals', { appliedQ, status, page }],
    queryFn: ({ signal }) =>
      fetchProposals(
        {
          q: appliedQ || undefined,
          status: status || undefined,
          page,
          pageSize: PAGE_SIZE,
        },
        signal,
      ),
  });

  const data = query.data;

  return (
    <div className="space-y-6 sm:space-y-7">
      <PageHeader
        title="Propuestas"
        description="Borradores personalizados por prospecto con oportunidades y evidencia. Genera con IA local o plantilla determinista, edita, controla el estado y prepara el envío desde tu correo."
        actions={
          <>
            <Button
              variant="secondary"
              onClick={() => void query.refetch()}
              disabled={query.isFetching}
            >
              <RefreshCw
                aria-hidden="true"
                className={query.isFetching ? 'animate-spin' : undefined}
              />
              Actualizar
            </Button>
            {canWrite ? (
              <Button onClick={() => setGenerateOpen(true)}>
                <Plus aria-hidden="true" />
                Generar propuesta
              </Button>
            ) : null}
          </>
        }
      />

      <form
        className="grid gap-3 rounded-2xl border border-white/[0.07] bg-surface p-4 shadow-panel sm:grid-cols-[minmax(0,1fr)_220px_auto] sm:items-end"
        onSubmit={(event) => {
          event.preventDefault();
          setPage(1);
          setAppliedQ(q.trim());
        }}
      >
        <Field label="Buscar propuestas">
          <div className="relative">
            <Search
              aria-hidden="true"
              className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-ink-500"
            />
            <Input
              value={q}
              onChange={(event) => setQ(event.target.value)}
              placeholder="Título, contenido, negocio…"
              className="pl-9"
            />
          </div>
        </Field>
        <Field label="Estado">
          <Select
            value={status}
            onChange={(event) => {
              setStatus(event.target.value as ProposalStatus | '');
              setPage(1);
            }}
          >
            <option value="">Todos los estados</option>
            {PROPOSAL_STATUSES.map((value) => (
              <option key={value} value={value}>
                {PROPOSAL_STATUS_LABELS[value]}
              </option>
            ))}
          </Select>
        </Field>
        <Button type="submit">
          <Search aria-hidden="true" />
          Buscar
        </Button>
      </form>

      {query.isPending ? (
        <LoadingState label="Cargando propuestas…" />
      ) : query.isError ? (
        <ErrorState
          message={getErrorMessage(query.error)}
          onRetry={() => void query.refetch()}
        />
      ) : !data ? null : data.items.length === 0 ? (
        <EmptyState
          icon={FileText}
          title="Sin propuestas"
          description="Genera una propuesta personalizada para un prospecto con oportunidades analizadas."
          action={
            canWrite ? (
              <Button onClick={() => setGenerateOpen(true)}>
                <Plus aria-hidden="true" />
                Generar primera propuesta
              </Button>
            ) : undefined
          }
        />
      ) : (
        <ul className="space-y-3">
          {data.items.map((proposal) => (
            <li key={proposal.id}>
              <article className="rounded-2xl border border-white/[0.07] bg-surface p-4 shadow-panel sm:p-5">
                <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
                  <div className="min-w-0">
                    <h2 className="text-base font-semibold tracking-tight text-ink-100">
                      {proposal.title}
                    </h2>
                    <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-ink-400">
                      {proposal.business ? (
                        <Link
                          href={`/prospectos/${proposal.business.id}`}
                          className="text-ink-300 hover:text-signal-400"
                        >
                          {proposal.business.name}
                        </Link>
                      ) : null}
                      {proposal.contact ? (
                        <span>
                          · {proposal.contact.name ?? proposal.contact.email ?? 'Contacto'}
                        </span>
                      ) : null}
                      {proposal.aiAnalysisId ? (
                        <Badge variant="info">Borrador con IA</Badge>
                      ) : (
                        <Badge variant="neutral">Plantilla</Badge>
                      )}
                      {proposal.editedByUser ? (
                        <Badge variant="warning">Editada</Badge>
                      ) : null}
                    </div>
                  </div>
                  <div className="flex shrink-0 flex-wrap items-center gap-2">
                    <ProposalStatusBadge status={proposal.status} />
                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={() => setProposalId(proposal.id)}
                    >
                      Abrir propuesta
                    </Button>
                  </div>
                </div>
                <p className="mt-2 line-clamp-2 whitespace-pre-line text-sm leading-relaxed text-ink-400">
                  {proposal.content}
                </p>
                <p className="mt-2 text-[11px] text-ink-500">
                  Actualizada el {formatDateTime(proposal.updatedAt)}
                  {proposal.sentAt
                    ? ` · Enviada el ${formatDateTime(proposal.sentAt)}`
                    : ''}
                </p>
              </article>
            </li>
          ))}
        </ul>
      )}

      {data && data.totalPages > 1 ? (
        <nav
          aria-label="Paginación de propuestas"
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
            Página {data.page} de {data.totalPages} · {data.total} propuesta(s)
          </span>
          <Button
            variant="secondary"
            size="sm"
            onClick={() => setPage((current) => Math.min(data.totalPages, current + 1))}
            disabled={page >= data.totalPages}
          >
            Siguiente
          </Button>
        </nav>
      ) : null}

      <ProposalGenerateDialog
        open={generateOpen}
        onOpenChange={setGenerateOpen}
        onGenerated={(proposal) => setProposalId(proposal.id)}
      />
      <ProposalDialog proposalId={proposalId} onClose={() => setProposalId(null)} />
    </div>
  );
}
