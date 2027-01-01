import type { Metadata } from 'next';
import { BusinessesView } from '@/features/businesses/components/businesses-view';

export const metadata: Metadata = {
  title: 'Prospectos',
};

export default function ProspectosPage() {
  return <BusinessesView />;
}
