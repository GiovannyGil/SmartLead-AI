import { CheckCircle2, Info, ShieldAlert, ShieldCheck } from 'lucide-react';
import type { ConnectorInfo } from '@smartlead/shared-types';
import { Badge } from '@/components/ui/badge';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';

export function ConnectorsPanel({ connectors }: { connectors: ConnectorInfo[] }) {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <ShieldCheck aria-hidden="true" className="size-4 text-signal-400" />
          Conectores de recolección
        </CardTitle>
        <CardDescription>
          Fuentes disponibles y restricciones de uso. Las fuentes no disponibles se
          informan explícitamente y no se eluden sus controles.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-3">
        <ul className="space-y-2.5">
          {connectors.map((connector) => (
            <li
              key={connector.id}
              className="rounded-xl border border-white/[0.06] bg-white/[0.02] p-3.5"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-sm font-medium text-ink-100">{connector.name}</p>
                  <p className="mt-1 text-xs leading-relaxed text-ink-400">
                    {connector.description}
                  </p>
                </div>
                <Badge variant={connector.available ? 'signal' : 'neutral'}>
                  {connector.available ? (
                    <CheckCircle2 aria-hidden="true" />
                  ) : (
                    <ShieldAlert aria-hidden="true" />
                  )}
                  {connector.available ? 'Disponible' : 'No disponible'}
                </Badge>
              </div>
              {connector.available ? (
                connector.attribution ? (
                  <p className="mt-2 flex items-start gap-1.5 text-[11px] leading-relaxed text-ink-500">
                    <Info aria-hidden="true" className="mt-0.5 size-3.5 shrink-0" />
                    {connector.attribution}
                  </p>
                ) : null
              ) : connector.reason ? (
                <p className="mt-2 rounded-lg border border-amber-400/15 bg-amber-400/[0.04] px-2.5 py-2 text-[11px] leading-relaxed text-amber-200/90">
                  {connector.reason}
                </p>
              ) : null}
            </li>
          ))}
        </ul>
        <p className="rounded-xl border border-sky-400/15 bg-sky-400/[0.04] px-3 py-2.5 text-[11px] leading-relaxed text-ink-400">
          No se realiza extracción automatizada no autorizada de Facebook, Instagram ni
          LinkedIn. Las redes sociales solo se integrarán mediante APIs oficiales y
          permisos aplicables. La información pública no se trata como libre de
          restricciones: cada registro conserva su fuente y condiciones de uso.
        </p>
      </CardContent>
    </Card>
  );
}
