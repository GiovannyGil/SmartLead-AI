import type { Metadata } from 'next';
import { AnalysisView } from '@/features/analysis/components/analysis-view';

export const metadata: Metadata = {
  title: 'Análisis',
};

export default function AnalisisPage() {
  return <AnalysisView />;
}
