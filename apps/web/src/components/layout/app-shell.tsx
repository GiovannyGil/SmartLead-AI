import { APP_VERSION } from '@smartlead/shared-constants';
import { UserMenu } from '@/features/auth/user-menu';
import { Brand } from './brand';
import { MobileNav } from './mobile-nav';
import { SidebarNav } from './sidebar-nav';

export function AppShell({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen">
      <a
        href="#contenido-principal"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-lg focus:bg-signal-500 focus:px-4 focus:py-2 focus:text-sm focus:font-semibold focus:text-graphite-950"
      >
        Saltar al contenido
      </a>

      <aside className="fixed inset-y-0 left-0 z-30 hidden w-[272px] flex-col border-r border-white/[0.07] bg-graphite-900/80 lg:flex">
        <div className="px-5 pb-6 pt-6">
          <Brand />
        </div>
        <div className="flex-1 overflow-y-auto px-3 pb-4">
          <SidebarNav />
        </div>
        <div className="space-y-3 border-t border-white/[0.07] p-4">
          <div className="rounded-xl border border-white/[0.06] bg-navy-900/60 px-3 py-2.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-medium text-ink-300">Plataforma local</span>
              <span className="inline-flex items-center gap-1.5 text-[11px] font-medium text-signal-400">
                <span
                  aria-hidden="true"
                  className="size-1.5 rounded-full bg-signal-500"
                />
                v{APP_VERSION}
              </span>
            </div>
            <p className="mt-1 text-[11px] leading-relaxed text-ink-500">
              Datos y modelos en tu entorno local
            </p>
          </div>
          <UserMenu />
        </div>
      </aside>

      <div className="lg:pl-[272px]">
        <header className="sticky top-0 z-20 flex h-14 items-center justify-between border-b border-white/[0.07] bg-graphite-950/85 px-4 backdrop-blur-sm lg:hidden">
          <Brand />
          <MobileNav />
        </header>
        <main
          id="contenido-principal"
          className="mx-auto w-full max-w-[1360px] px-4 py-6 sm:px-6 lg:px-10 lg:py-10"
        >
          {children}
        </main>
      </div>
    </div>
  );
}
