'use client';

import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import { Radar } from 'lucide-react';
import { PageHeader } from '@/components/layout/page-header';
import { Button } from '@/components/ui/button';
import { ErrorState, LoadingState } from '@/components/ui/states';
import { fetchDashboardOverview } from '@/services/settings.service';
import { getErrorMessage } from '@/services/api';
import { ActivityChart } from './activity-chart';
import { GettingStarted } from './getting-started';
import { KpiGrid } from './kpi-grid';
import { SystemStatusPanel } from './system-status-panel';

export function DashboardView() {
  const overviewQuery = useQuery({
    queryKey: ['dashboard', 'overview'],
    queryFn: ({ signal }) => fetchDashboardOverview(signal),
  });

  return (
    <div className="space-y-7 sm:space-y-8">
      <PageHeader
        title="Panel de control"
        description="Descubre, analiza y prioriza oportunidades comerciales con inteligencia local."
        actions={
          <Button asChild>
            <Link href="/buscar">
              <Radar aria-hidden="true" />
              Buscar negocios
            </Link>
          </Button>
        }
      />

      {overviewQuery.isPending ? (
        <LoadingState label="Cargando métricas comerciales…" />
      ) : overviewQuery.isError ? (
        <ErrorState
          message={getErrorMessage(overviewQuery.error)}
          onRetry={() => void overviewQuery.refetch()}
        />
      ) : (
        <>
          <KpiGrid metrics={overviewQuery.data.metrics} />

          <div className="grid gap-5 xl:grid-cols-[minmax(0,1.65fr)_minmax(0,1fr)]">
            <ActivityChart data={overviewQuery.data.activity} />
            <SystemStatusPanel />
          </div>

          {overviewQuery.data.metrics.totalBusinesses === 0 ? <GettingStarted /> : null}
        </>
      )}
    </div>
  );
}
