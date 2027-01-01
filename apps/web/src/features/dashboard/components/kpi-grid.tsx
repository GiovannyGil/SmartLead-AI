import {
  Building2,
  Clock3,
  FileText,
  MessageSquareText,
  PhoneCall,
  ScanSearch,
  Target,
} from 'lucide-react';
import type { DashboardMetrics } from '@smartlead/shared-types';
import { percentage } from '@/lib/format';
import { KpiCard } from './kpi-card';

interface KpiGridProps {
  metrics: DashboardMetrics;
}

export function KpiGrid({ metrics }: KpiGridProps) {
  return (
    <section aria-labelledby="kpi-heading">
      <h2 id="kpi-heading" className="sr-only">
        Métricas comerciales
      </h2>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <KpiCard
          featured
          label="Negocios descubiertos"
          value={metrics.totalBusinesses}
          hint="Base total de negocios recopilados"
          icon={Building2}
          progress={{
            value: percentage(
              metrics.analyzedBusinesses,
              metrics.totalBusinesses,
            ),
            label: 'Analizados sobre el total',
          }}
        />
        <KpiCard
          label="Analizados"
          value={metrics.analyzedBusinesses}
          hint="Con diagnóstico disponible"
          icon={ScanSearch}
        />
        <KpiCard
          label="Pendientes de análisis"
          value={metrics.pendingProspects}
          hint="En cola o sin evaluar"
          icon={Clock3}
        />
        <KpiCard
          label="Alto potencial"
          value={metrics.highPotentialProspects}
          hint="Prioridad comercial alta"
          icon={Target}
        />
        <KpiCard
          label="Contactables"
          value={metrics.contactableProspects}
          hint="Con canal de contacto válido"
          icon={PhoneCall}
        />
        <KpiCard
          label="Propuestas generadas"
          value={metrics.generatedProposals}
          hint="Borradores y propuestas"
          icon={FileText}
        />
        <KpiCard
          label="Comunicaciones gestionadas"
          value={metrics.managedCommunications}
          hint="Registro de seguimiento"
          icon={MessageSquareText}
        />
      </div>
    </section>
  );
}
