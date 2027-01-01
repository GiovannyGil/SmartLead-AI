import Link from 'next/link';
import { APP_NAME } from '@smartlead/shared-constants';
import { cn } from '@/lib/utils';

interface BrandProps {
  className?: string;
  onNavigate?: () => void;
}

export function Brand({ className, onNavigate }: BrandProps) {
  return (
    <Link
      href="/"
      onClick={onNavigate}
      aria-label={`${APP_NAME} — Ir al panel de control`}
      className={cn('inline-flex items-center gap-3 rounded-lg', className)}
    >
      <span className="grid size-9 shrink-0 place-items-center rounded-[10px] border border-signal-500/30 bg-navy-800 text-signal-500">
        <svg
          viewBox="0 0 24 24"
          fill="none"
          aria-hidden="true"
          className="size-5"
        >
          <path
            d="M5 16a11 11 0 0 1 11-11"
            stroke="currentColor"
            strokeOpacity="0.55"
            strokeWidth="1.8"
            strokeLinecap="round"
          />
          <path
            d="M5 20a15 15 0 0 1 15-15"
            stroke="currentColor"
            strokeOpacity="0.22"
            strokeWidth="1.8"
            strokeLinecap="round"
          />
          <circle cx="18.5" cy="5.5" r="2" fill="currentColor" />
        </svg>
      </span>
      <span className="flex flex-col leading-none">
        <span className="text-[0.975rem] font-semibold tracking-tight text-ink-100">
          SmartLead
          <span className="text-signal-500"> AI</span>
        </span>
        <span className="mt-1 text-[0.7rem] font-medium text-ink-500">
          Inteligencia comercial
        </span>
      </span>
    </Link>
  );
}
