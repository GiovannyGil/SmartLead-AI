import { Clock3 } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { PageHeader } from './page-header';

interface SectionPlaceholderProps {
  title: string;
  description: string;
  phase: string;
  features: string[];
}

/**
 * Seccion planificada para una fase posterior. Mantiene la navegacion
 * completa sin simular funcionalidad que aun no existe.
 */
export function SectionPlaceholder({
  title,
  description,
  phase,
  features,
}: SectionPlaceholderProps) {
  return (
    <div className="space-y-8">
      <PageHeader
        title={title}
        description={description}
        actions={
          <Badge variant="info">
            <Clock3 />
            {phase}
          </Badge>
        }
      />

      <Card>
        <CardHeader className="border-b border-white/[0.06] pb-5 sm:pb-5">
          <CardTitle>Planificado para {phase}</CardTitle>
          <CardDescription>
            La ruta y el layout ya hacen parte de la fundación. El módulo
            funcional se implementará en la fase indicada, siguiendo el
            roadmap del README.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <ul className="grid gap-2.5 sm:grid-cols-2">
            {features.map((feature) => (
              <li
                key={feature}
                className="flex items-start gap-2.5 rounded-xl border border-white/[0.05] bg-white/[0.02] px-3.5 py-3 text-sm leading-relaxed text-ink-300"
              >
                <span
                  aria-hidden="true"
                  className="mt-1.5 size-1.5 shrink-0 rounded-full bg-signal-500/80"
                />
                {feature}
              </li>
            ))}
          </ul>
        </CardContent>
      </Card>
    </div>
  );
}
