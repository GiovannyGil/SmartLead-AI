'use client';

export function UserMenu() {
  return (
    <div className="space-y-2">
      <div className="flex items-center gap-2.5">
        <span
          aria-hidden="true"
          className="grid size-8 shrink-0 place-items-center rounded-lg border border-signal-500/20 bg-navy-800 text-xs font-semibold text-signal-400"
        >
          UP
        </span>
        <div className="min-w-0 flex-1">
          <p className="truncate text-xs font-medium text-ink-100">Uso personal</p>
          <p className="truncate text-[11px] text-ink-500">Modo local sin sesión</p>
        </div>
      </div>
      <p className="text-[11px] text-ink-500">Acceso completo</p>
    </div>
  );
}
