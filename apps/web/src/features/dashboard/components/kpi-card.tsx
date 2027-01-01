import type { LucideIcon } from 'lucide-react';
import { Card } from '@/components/ui/card';
import { formatNumber } from '@/lib/format';
import { cn } from '@/lib/utils';

interface KpiCardProps {
  label: string;
  value: number;
  hint?: string;
  icon: LucideIcon;
  featured?: boolean;
  progress?: {
    value: number;
    label: string;
  };
}

export function KpiCard({
  label,
  value,
  hint,
  icon: Icon,
  featured = false,
  progress,
}: KpiCardProps) {
  return (
    <Card
      className={cn(
        'relative overflow-hidden p-5',
        featured && 'border-signal-500/20 bg-navy-900 sm:col-span-2',
      )}
    >
      {featured ? (
        <svg
          viewBox="0 0 200 200"
          fill="none"
          aria-hidden="true"
          className="pointer-events-none absolute -right-10 -top-14 size-52 text-signal-500/[0.08]"
        >
          <circle cx="100" cy="100" r="38" stroke="currentColor" strokeWidth="1.5" />
          <circle cx="100" cy="100" r="66" stroke="currentColor" strokeWidth="1.5" />
          <circle cx="100" cy="100" r="94" stroke="currentColor" strokeWidth="1.5" />
        </svg>
      ) : null}

      <div className="relative flex items-start justify-between gap-4">
        <div className="min-w-0">
          <p className="text-sm font-medium text-ink-400">{label}</p>
          <p className="mt-2 text-3xl font-semibold tabular-nums tracking-tight text-ink-100">
            {formatNumber(value)}
          </p>
          {hint ? (
            <p className="mt-1.5 text-xs leading-relaxed text-ink-500">{hint}</p>
          ) : null}
        </div>
        <span
          className={cn(
            'grid size-9 shrink-0 place-items-center rounded-lg border',
            featured
              ? 'border-signal-500/20 bg-signal-500/10 text-signal-400'
              : 'border-white/[0.07] bg-white/[0.03] text-ink-400',
          )}
        >
          <Icon className="size-[18px]" aria-hidden="true" />
        </span>
      </div>

      {progress ? (
        <div className="relative mt-4">
          <div className="flex items-center justify-between gap-2 text-xs text-ink-500">
            <span>{progress.label}</span>
            <span className="tabular-nums text-ink-300">{progress.value}%</span>
          </div>
          <div
            role="progressbar"
            aria-label={progress.label}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={progress.value}
            className="mt-2 h-1.5 overflow-hidden rounded-full bg-white/[0.07]"
          >
            <div
              className="h-full rounded-full bg-signal-500"
              style={{ width: `${Math.min(100, Math.max(0, progress.value))}%` }}
            />
          </div>
        </div>
      ) : null}
    </Card>
  );
}
