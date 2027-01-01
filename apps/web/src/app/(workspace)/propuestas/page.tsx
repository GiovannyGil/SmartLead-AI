import type { Metadata } from 'next';
import { ProposalsView } from '@/features/proposals/components/proposals-view';

export const metadata: Metadata = {
  title: 'Propuestas',
};

export default function PropuestasPage() {
  return <ProposalsView />;
}
