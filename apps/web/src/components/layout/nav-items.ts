import {
  Building2,
  FileText,
  LayoutDashboard,
  Megaphone,
  Radar,
  ScanSearch,
  Settings2,
  UsersRound,
} from 'lucide-react';
import type { NavGroup } from '@/types/navigation';

export const NAV_GROUPS: NavGroup[] = [
  {
    label: 'Operación',
    items: [
      { label: 'Panel de control', href: '/', icon: LayoutDashboard },
      { label: 'Buscar negocios', href: '/buscar', icon: Radar },
      { label: 'Prospectos', href: '/prospectos', icon: Building2 },
      { label: 'Análisis', href: '/analisis', icon: ScanSearch },
    ],
  },
  {
    label: 'Comercial',
    items: [
      { label: 'Contactos', href: '/contactos', icon: UsersRound },
      { label: 'Propuestas', href: '/propuestas', icon: FileText },
      { label: 'Campañas', href: '/campanas', icon: Megaphone },
    ],
  },
  {
    label: 'Sistema',
    items: [
      { label: 'Configuración', href: '/configuracion', icon: Settings2 },
    ],
  },
];
