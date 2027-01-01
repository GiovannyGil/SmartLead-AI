import type { LucideIcon } from 'lucide-react';
import { AlertTriangle, Inbox, LoaderCircle, RefreshCw } from 'lucide-react';
import { cn } from '@/lib/utils';
import { Button } from './button';

export function Spinner({ className }: { className?: string }) {
  return (
    <LoaderCircle
      aria-hidden="true"
      className={cn('size-4 animate-spin', className)}
    />
  );
}

export function LoadingState({ label = 'Cargando información…' }: { label?: string }) {
  return (
    <div
      role="status"
      aria-live="polite"
      className="flex items-center justify-center gap-2.5 rounded-xl border border-white/[0.06] bg-white/[0.02] px-4 py-10 text-sm text-ink-400"
    >
      <Spinner />
      {label}
    </div>
  );
}

export function ErrorState({
  message,
  onRetry,
  title = 'No se pudo cargar la información',
}: {
  message: string;
  onRetry?: () => void;
  title?: string;
}) {
  return (
    <div
      role="alert"
      className="rounded-xl border border-red-400/20 bg-red-400/[0.05] p-5"
    >
      <div className="flex items-start gap-3">
        <AlertTriangle aria-hidden="true" className="mt-0.5 size-5 shrink-0 text-red-300" />
        <div className="min-w-0 flex-1">
          <p className="text-sm font-medium text-red-200">{title}</p>
          <p className="mt-1 text-sm leading-relaxed text-ink-300">{message}</p>
          {onRetry ? (
            <Button variant="secondary" size="sm" className="mt-3" onClick={onRetry}>
              <RefreshCw aria-hidden="true" />
              Reintentar
            </Button>
          ) : null}
        </div>
      </div>
    </div>
  );
}

type AlertVariant = 'error' | 'success' | 'warning' | 'info';

const alertStyles: Record<AlertVariant, string> = {
  error: 'border-red-400/25 bg-red-400/[0.06] text-red-200',
  success: 'border-signal-500/25 bg-signal-500/[0.07] text-signal-400',
  warning: 'border-amber-400/25 bg-amber-400/[0.06] text-amber-200',
  info: 'border-sky-400/25 bg-sky-400/[0.06] text-sky-200',
};

export function Alert({
  variant = 'info',
  children,
  className,
}: {
  variant?: AlertVariant;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div
      role={variant === 'error' ? 'alert' : 'status'}
      className={cn(
        'rounded-xl border px-3.5 py-2.5 text-sm leading-relaxed',
        alertStyles[variant],
        className,
      )}
    >
      {children}
    </div>
  );
}

export function EmptyState({
  icon: Icon = Inbox,
  title,
  description,
  action,
}: {
  icon?: LucideIcon;
  title: string;
  description?: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-white/[0.09] bg-white/[0.015] px-6 py-12 text-center">
      <span className="grid size-11 place-items-center rounded-xl border border-white/[0.07] bg-white/[0.03] text-ink-400">
        <Icon aria-hidden="true" className="size-5" />
      </span>
      <h3 className="mt-4 text-sm font-semibold text-ink-100">{title}</h3>
      {description ? (
        <p className="mt-1.5 max-w-md text-sm leading-relaxed text-ink-400">
          {description}
        </p>
      ) : null}
      {action ? <div className="mt-4">{action}</div> : null}
    </div>
  );
}

export function ProgressBar({
  value,
  label,
  className,
}: {
  value: number;
  label?: string;
  className?: string;
}) {
  const clamped = Math.min(100, Math.max(0, Math.round(value)));
  return (
    <div className={className}>
      {label ? (
        <div className="mb-1 flex items-center justify-between text-xs text-ink-500">
          <span>{label}</span>
          <span className="tabular-nums text-ink-300">{clamped}%</span>
        </div>
      ) : null}
      <div
        role="progressbar"
        aria-label={label ?? 'Progreso'}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={clamped}
        className="h-1.5 overflow-hidden rounded-full bg-white/[0.07]"
      >
        <div
          className="h-full rounded-full bg-signal-500 transition-[width] duration-300"
          style={{ width: `${clamped}%` }}
        />
      </div>
    </div>
  );
}
