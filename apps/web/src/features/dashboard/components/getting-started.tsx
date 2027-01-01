import { Badge } from '@/components/ui/badge';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';

const STEPS = [
  {
    title: 'Infraestructura',
    description: 'Levanta PostgreSQL y Redis con Docker Compose.',
    command: 'docker compose up -d',
  },
  {
    title: 'Base de datos',
    description: 'Aplica el esquema de Prisma sobre la base local.',
    command: 'pnpm db:migrate',
  },
  {
    title: 'API y web',
    description: 'Inicia NestJS y Next.js en modo desarrollo.',
    command: 'pnpm dev',
  },
  {
    title: 'Worker Python',
    description: 'Levanta el servicio FastAPI en el puerto 8000.',
    command: 'pnpm dev:worker',
  },
];

export function GettingStarted() {
  return (
    <Card>
      <CardHeader className="flex-row flex-wrap items-start justify-between gap-3">
        <div className="space-y-1.5">
          <CardTitle>Puesta en marcha local</CardTitle>
          <CardDescription>
            Aún no hay negocios registrados. Sigue estos pasos para empezar a operar.
          </CardDescription>
        </div>
        <Badge variant="neutral">Guía rápida</Badge>
      </CardHeader>
      <CardContent>
        <ol className="grid gap-3 md:grid-cols-2">
          {STEPS.map((step, index) => (
            <li
              key={step.title}
              className="rounded-xl border border-white/[0.05] bg-white/[0.015] p-4"
            >
              <div className="flex items-start gap-3">
                <span className="grid size-6 shrink-0 place-items-center rounded-md border border-signal-500/25 bg-signal-500/10 text-xs font-semibold tabular-nums text-signal-400">
                  {index + 1}
                </span>
                <div className="min-w-0 flex-1">
                  <h3 className="text-sm font-semibold text-ink-100">
                    {step.title}
                  </h3>
                  <p className="mt-1 text-xs leading-relaxed text-ink-400">
                    {step.description}
                  </p>
                  <code className="mt-3 inline-block rounded-md border border-white/[0.06] bg-graphite-950/80 px-2.5 py-1.5 font-mono text-[11px] text-ink-300">
                    {step.command}
                  </code>
                </div>
              </div>
            </li>
          ))}
        </ol>
        <p className="mt-4 text-xs leading-relaxed text-ink-500">
          La guía completa (requisitos, migraciones, Ollama y solución de
          problemas) está en{' '}
          <code className="font-mono text-[11px] text-ink-300">
            docs/development/local-setup.md
          </code>
          .
        </p>
      </CardContent>
    </Card>
  );
}
