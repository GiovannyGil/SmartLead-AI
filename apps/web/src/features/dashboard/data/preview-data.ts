import type { DashboardOverview } from '@smartlead/shared-types';

/**
 * Datos de ejemplo SOLO para validar el diseno del dashboard en la Fase 1.
 * Se reemplazaran por datos reales cuando exista el modulo de gestion de
 * negocios (Fase 2). La interfaz los marca visiblemente como vista previa.
 */
export const previewDashboardOverview: DashboardOverview = {
  isPreview: true,
  metrics: {
    totalBusinesses: 128,
    analyzedBusinesses: 64,
    pendingProspects: 41,
    highPotentialProspects: 18,
    contactableProspects: 93,
    generatedProposals: 12,
    managedCommunications: 27,
  },
  activity: [
    { date: '2026-12-18', label: '18 dic', businesses: 4, analyses: 2, proposals: 0 },
    { date: '2026-12-19', label: '19 dic', businesses: 6, analyses: 4, proposals: 1 },
    { date: '2026-12-20', label: '20 dic', businesses: 3, analyses: 3, proposals: 0 },
    { date: '2026-12-21', label: '21 dic', businesses: 8, analyses: 5, proposals: 1 },
    { date: '2026-12-22', label: '22 dic', businesses: 5, analyses: 4, proposals: 0 },
    { date: '2026-12-23', label: '23 dic', businesses: 9, analyses: 6, proposals: 2 },
    { date: '2026-12-24', label: '24 dic', businesses: 7, analyses: 5, proposals: 1 },
    { date: '2026-12-25', label: '25 dic', businesses: 10, analyses: 7, proposals: 1 },
    { date: '2026-12-26', label: '26 dic', businesses: 6, analyses: 5, proposals: 0 },
    { date: '2026-12-27', label: '27 dic', businesses: 8, analyses: 6, proposals: 1 },
    { date: '2026-12-28', label: '28 dic', businesses: 11, analyses: 8, proposals: 2 },
    { date: '2026-12-29', label: '29 dic', businesses: 7, analyses: 6, proposals: 1 },
    { date: '2026-12-30', label: '30 dic', businesses: 12, analyses: 9, proposals: 2 },
    { date: '2026-12-31', label: '31 dic', businesses: 9, analyses: 7, proposals: 1 },
  ],
};
