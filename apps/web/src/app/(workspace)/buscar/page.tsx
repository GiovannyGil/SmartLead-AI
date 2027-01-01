import type { Metadata } from 'next';
import { SearchesView } from '@/features/searches/components/searches-view';

export const metadata: Metadata = {
  title: 'Buscar negocios',
};

export default function BuscarPage() {
  return <SearchesView />;
}
