'use client';

import { RefreshCw } from 'lucide-react';
import type {
  HealthServiceName,
  ServiceHealthStatus,
} from '@smartlead/shared-types';
import { Badge, type BadgeVariant } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { useSystemHealth } from '@/hooks/use-system-health';
import { formatLatency } from '@/lib/format';
import { cn } from '@/lib/utils';

const SERVICE_ORDER: Array<{ name: HealthServiceName; label: string }> = [
  { name: 'database', label: 'PostgreSQL' },
  { name: 'redis', label: 'Redis' },
  { name: 'ollama', label: 'Ollama' },
  { name: 'worker', label: 'Worker Python' },
];

const STATUS_META: Record<
  ServiceHealthStatus,
  { label: string; dot: string; text: string }
> = {
  up: {
    label: 'Activo',
    dot: 'bg-signal-500',
    text: 'text-signal-400',
  },
  degraded: {
    label: 'Degradado',
    dot: 'bg-amber-400',
    text: 'text-amber-300',
  },
  down: {
    label: 'Sin conexión',
    dot: 'bg-red-400',
    text: 'text-red-300',
  },
  not_configured: {
    label: 'No configurado',
    dot: 'bg-ink-500',
    text: 'text-ink-400',
  },
};

const UNKNOWN_META = {
  label: 'Sin datos',
  dot: 'bg-ink-500',
  text: 'text-ink-400',
};

export function SystemStatusPanel() {
  const { data, error, isError, isFetching, isPending, refetch, dataUpdatedAt } =
    useSystemHealth();

  let overall: { label: string; variant: BadgeVariant } = {
    label: 'Comprobando',
    variant: 'neutral',
  };
  if (isError) {
    overall = { label: 'API sin conexión', variant: 'danger' };
  } else if (data) {
    overall =
      data.status === 'ok'
        ? { label: 'Operativo', variant: 'signal' }
        : { label: 'Degradado', variant: 'warning' };
  }

  return (
    <Card className="flex flex-col">
      <CardHeader className="flex-row items-start justify-between gap-4">
        <div className="space-y-1.5">
          <CardTitle>Estado del sistema</CardTitle>
          <CardDescription>Servicios locales en tiempo real</CardDescription>
        </div>
        <div className="flex shrink-0 items-center gap-1.5">
          <Badge variant={overall.variant}>{overall.label}</Badge>
          <Button
            variant="ghost"
            size="icon"
            className="size-8"
            onClick={() => void refetch()}
            disabled={isFetching}
            aria-label="Actualizar estado del sistema"
          >
            <RefreshCw
              className={cn('size-4', isFetching && 'animate-spin')}
              aria-hidden="true"
            />
          </Button>
        </div>
      </CardHeader>

      <CardContent className="flex flex-1 flex-col gap-4">
        {isError ? (
          <div
            role="alert"
            className="rounded-xl border border-red-400/20 bg-red-400/[0.05] p-4"
          >
            <p className="text-sm font-medium text-red-200">
              No se pudo consultar el API
            </p>
            <p className="mt-1 text-xs leading-relaxed text-ink-400">
              {error instanceof Error
                ? error.message
                : 'Error desconocido al consultar el estado.'}
            </p>
            <p className="mt-2.5 text-xs leading-relaxed text-ink-500">
              Inicia el backend con{' '}
              <code className="rounded bg-white/[0.06] px-1.5 py-0.5 font-mono text-[11px] text-ink-300">
                pnpm dev:api
              </code>
            </p>
          </div>
        ) : null}

        <ul className="space-y-2.5" aria-label="Estado de dependencias">
          {SERVICE_ORDER.map(({ name, label }) => {
            const service = data?.services.find((item) => item.name === name);
            const meta =
              isPending || isError || !service
                ? UNKNOWN_META
                : STATUS_META[service.status];
            const detail = isPending
              ? 'Comprobando…'
              : isError || !service
                ? 'Sin datos del API'
                : service.detail;

            return (
              <li
                key={name}
                className="flex items-center justify-between gap-3 rounded-xl border border-white/[0.05] bg-white/[0.02] px-3.5 py-3"
              >
                <div className="flex min-w-0 items-center gap-3">
                  <span
                    aria-hidden="true"
                    className={cn(
                      'size-2 shrink-0 rounded-full',
                      meta.dot,
                      isPending && 'animate-pulse-dot',
                    )}
                  />
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-ink-100">{label}</p>
                    <p className="truncate text-xs text-ink-500">{detail}</p>
                  </div>
                </div>
                <div className="shrink-0 text-right">
                  <p className={cn('text-xs font-medium', meta.text)}>
                    {isPending ? '—' : meta.label}
                  </p>
                  <p className="mt-0.5 text-[11px] tabular-nums text-ink-500">
                    {isPending || isError || !service
                      ? ''
                      : formatLatency(service.latencyMs)}
                  </p>
                </div>
              </li>
            );
          })}
        </ul>

        <div className="mt-auto flex items-center justify-between gap-2 border-t border-white/[0.06] pt-3 text-[11px] text-ink-500">
          <span>
            {dataUpdatedAt > 0
              ? `Actualizado ${new Date(dataUpdatedAt).toLocaleTimeString(
                  'es-CO',
                  { hour: '2-digit', minute: '2-digit', second: '2-digit' },
                )}`
              : 'Esperando primera lectura'}
          </span>
          <span>Refresco cada 15 s</span>
        </div>
      </CardContent>
    </Card>
  );
}
