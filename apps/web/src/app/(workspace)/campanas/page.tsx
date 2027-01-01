import type { Metadata } from 'next';
import { CampaignsView } from '@/features/campaigns/components/campaigns-view';

export const metadata: Metadata = {
  title: 'Campañas',
};

export default function CampanasPage() {
  return <CampaignsView />;
}
