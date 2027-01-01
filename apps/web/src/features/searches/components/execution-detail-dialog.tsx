'use client';

import Link from 'next/link';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { SearchExecutionDto } from '@smartlead/shared-types';
import { Badge, type BadgeVariant } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import {
  Alert,
  EmptyState,
  ErrorState,
  LoadingState,
  ProgressBar,
  Spinner,
} from '@/components/ui/states';
import { formatDateTime, formatDuration } from '@/lib/format';
import { getErrorMessage } from '@/services/api';
import {
  cancelExecution,
  fetchExecution,
} from '@/services/searches.service';

const STATUS_META: Record<
  SearchExecutionDto['status'],
  { label: string; variant: BadgeVariant }
> = {
  PENDING: { label: 'Pendiente', variant: 'neutral' },
  QUEUED: { label: 'En cola', variant: 'info' },
  RUNNING: { label: 'En ejecución', variant: 'warning' },
  COMPLETED: { label: 'Completada', variant: 'signal' },
  FAILED: { label: 'Fallida', variant: 'danger' },
  CANCELLED: { label: 'Cancelada', variant: 'neutral' },
};

export function ExecutionStatusBadge({ status }: { status: SearchExecutionDto['status'] }) {
  const meta = STATUS_META[status] ?? STATUS_META.PENDING;
  return <Badge variant={meta.variant}>{meta.label}</Badge>;
}

function isActiveStatus(status: string): boolean {
  return status === 'PENDING' || status === 'QUEUED' || status === 'RUNNING';
}

export function ExecutionDetailDialog({
  executionId,
  onClose,
}: {
  executionId: string | null;
  onClose: () => void;
}) {
  const queryClient = useQueryClient();
  const query = useQuery({
    queryKey: ['searches', 'execution', executionId],
    queryFn: ({ signal }) => fetchExecution(executionId as string, signal),
    enabled: Boolean(executionId),
    refetchInterval: (q) => {
      const data = q.state.data;
      return data && isActiveStatus(data.status) ? 2000 : false;
    },
  });

  const cancelMutation = useMutation({
    mutationFn: (id: string) => cancelExecution(id),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['searches'] });
      void queryClient.invalidateQueries({ queryKey: ['searches', 'execution', executionId] });
    },
  });

  const execution = query.data;
  const duration =
    execution?.startedAt && execution.finishedAt
      ? formatDuration(
          new Date(execution.finishedAt).getTime() -
            new Date(execution.startedAt).getTime(),
        )
      : null;

  return (
    <Dialog open={Boolean(executionId)} onOpenChange={(open) => !open && onClose()}>
      <DialogContent
        title="Detalle de ejecución"
        description="Avance, trabajos por conector y errores registrados."
        size="lg"
      >
        {query.isPending ? (
          <LoadingState label="Consultando ejecución…" />
        ) : query.isError ? (
          <ErrorState
            message={getErrorMessage(query.error)}
            onRetry={() => void query.refetch()}
          />
        ) : execution ? (
          <div className="space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-white/[0.06] bg-white/[0.02] p-4">
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <ExecutionStatusBadge status={execution.status} />
                  <span className="text-sm text-ink-300">
                    {execution.foundCount} negocio(s) encontrado(s)
                  </span>
                </div>
                <p className="text-xs text-ink-500">
                  Inicio: {formatDateTime(execution.startedAt)} · Fin:{' '}
                  {formatDateTime(execution.finishedAt)}
                  {duration ? ` · Duración: ${duration}` : ''}
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                {isActiveStatus(execution.status) ? (
                  <Button
                    variant="danger"
                    size="sm"
                    onClick={() => cancelMutation.mutate(execution.id)}
                    disabled={cancelMutation.isPending}
                  >
                    {cancelMutation.isPending ? <Spinner /> : null}
                    Cancelar ejecución
                  </Button>
                ) : null}
                {execution.status === 'COMPLETED' ? (
                  <Button asChild variant="secondary" size="sm">
                    <Link href="/prospectos" onClick={onClose}>
                      Ver prospectos
                    </Link>
                  </Button>
                ) : null}
              </div>
            </div>

            <ProgressBar
              value={execution.progress}
              label={isActiveStatus(execution.status) ? 'Progreso (se actualiza automáticamente)' : 'Progreso'}
            />

            {cancelMutation.isError ? (
              <Alert variant="error">{getErrorMessage(cancelMutation.error)}</Alert>
            ) : null}
            {execution.error ? (
              <Alert variant="error">{execution.error}</Alert>
            ) : null}

            <section aria-label="Trabajos por conector" className="space-y-2.5">
              <h3 className="text-sm font-semibold text-ink-200">
                Trabajos por conector ({execution.jobs.length})
              </h3>
              {execution.jobs.length === 0 ? (
                <EmptyState
                  title="Sin trabajos registrados"
                  description="La ejecución aún no ha generado trabajos por conector."
                />
              ) : (
                <ul className="space-y-2.5">
                  {execution.jobs.map((job) => {
                    const meta = STATUS_META[job.status] ?? STATUS_META.PENDING;
                    return (
                      <li
                        key={job.id}
                        className="rounded-xl border border-white/[0.06] bg-white/[0.02] p-3.5"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="text-sm font-medium text-ink-100">
                              {job.connector || job.sourceType}
                            </span>
                            <Badge variant="neutral">{job.sourceType}</Badge>
                            <Badge variant={meta.variant}>{meta.label}</Badge>
                          </div>
                          <span className="text-xs tabular-nums text-ink-500">
                            Intentos {job.attempts}/{job.maxAttempts}
                          </span>
                        </div>
                        <ProgressBar value={job.progress} className="mt-2.5" />
                        {job.error ? (
                          <p className="mt-2 rounded-lg border border-red-400/15 bg-red-400/[0.04] px-2.5 py-1.5 text-xs text-red-200">
                            {job.error}
                          </p>
                        ) : null}
                        {job.result ? (
                          <details className="mt-2">
                            <summary className="cursor-pointer text-xs text-ink-400 hover:text-ink-200">
                              Resultado del conector
                            </summary>
                            <pre className="mt-2 max-h-44 overflow-auto rounded-lg bg-graphite-950/70 p-2.5 font-mono text-[11px] leading-relaxed text-ink-300">
                              {JSON.stringify(job.result, null, 2)}
                            </pre>
                          </details>
                        ) : null}
                      </li>
                    );
                  })}
                </ul>
              )}
            </section>
          </div>
        ) : null}
      </DialogContent>
    </Dialog>
  );
}
