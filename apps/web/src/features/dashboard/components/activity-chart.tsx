import type { ActivityPoint } from '@smartlead/shared-types';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';

interface ActivityChartProps {
  data: ActivityPoint[];
}

type SeriesKey = 'businesses' | 'analyses' | 'proposals';

const SERIES: Array<{
  key: SeriesKey;
  label: string;
  barClass: string;
  dotClass: string;
}> = [
  {
    key: 'businesses',
    label: 'Negocios',
    barClass: 'fill-signal-500',
    dotClass: 'bg-signal-500',
  },
  {
    key: 'analyses',
    label: 'Análisis',
    barClass: 'fill-data-blue',
    dotClass: 'bg-data-blue',
  },
  {
    key: 'proposals',
    label: 'Propuestas',
    barClass: 'fill-ink-400',
    dotClass: 'bg-ink-400',
  },
];

const WIDTH = 760;
const HEIGHT = 252;
const PADDING = { top: 14, right: 8, bottom: 30, left: 32 };
const PLOT_WIDTH = WIDTH - PADDING.left - PADDING.right;
const PLOT_HEIGHT = HEIGHT - PADDING.top - PADDING.bottom;

export function ActivityChart({ data }: ActivityChartProps) {
  const rawMax = Math.max(
    1,
    ...data.flatMap((point) => [
      point.businesses,
      point.analyses,
      point.proposals,
    ]),
  );
  const maxValue = Math.max(4, Math.ceil(rawMax / 4) * 4);
  const ticks = [0, 0.25, 0.5, 0.75, 1].map((ratio) => ({
    y: PADDING.top + PLOT_HEIGHT - PLOT_HEIGHT * ratio,
    value: Math.round(maxValue * ratio),
  }));
  const groupWidth = data.length > 0 ? PLOT_WIDTH / data.length : PLOT_WIDTH;
  const barWidth = Math.min(8, Math.max(4, groupWidth / 5));
  const barGap = 3;
  const seriesWidth =
    SERIES.length * barWidth + (SERIES.length - 1) * barGap;

  return (
    <Card className="flex flex-col">
      <CardHeader className="flex-row flex-wrap items-start justify-between gap-4">
        <div className="space-y-1.5">
          <CardTitle>Actividad comercial</CardTitle>
          <CardDescription>
            Últimos 7 días · evolución de descubrimientos, análisis y
            propuestas
          </CardDescription>
        </div>
        <ul className="flex flex-wrap items-center gap-x-4 gap-y-1.5" aria-label="Series del gráfico">
          {SERIES.map((series) => (
            <li
              key={series.key}
              className="flex items-center gap-2 text-xs text-ink-400"
            >
              <span
                aria-hidden="true"
                className={`size-2.5 rounded-sm ${series.dotClass}`}
              />
              {series.label}
            </li>
          ))}
        </ul>
      </CardHeader>

      <CardContent className="flex-1 pt-5 sm:pt-6">
        <svg
          viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
          className="h-auto w-full"
          role="img"
          aria-label="Gráfico de barras agrupadas con la actividad comercial de los últimos 7 días."
        >
          {ticks.map((tick) => (
            <g key={tick.value}>
              <line
                x1={PADDING.left}
                x2={WIDTH - PADDING.right}
                y1={tick.y}
                y2={tick.y}
                stroke="currentColor"
                className="text-white/[0.06]"
                strokeWidth="1"
              />
              <text
                x={PADDING.left - 8}
                y={tick.y + 3.5}
                textAnchor="end"
                fontSize="10.5"
                className="fill-ink-500"
              >
                {tick.value}
              </text>
            </g>
          ))}

          {data.map((point, index) => {
            const groupX = PADDING.left + index * groupWidth;
            const centerX = groupX + groupWidth / 2;
            const startX = centerX - seriesWidth / 2;
            const summary = SERIES.map(
              (series) => `${series.label}: ${point[series.key]}`,
            ).join(', ');

            return (
              <g key={point.date}>
                <title>{`${point.label} — ${summary}`}</title>
                {SERIES.map((series, seriesIndex) => {
                  const value = point[series.key];
                  const barHeight = (value / maxValue) * PLOT_HEIGHT;
                  const x = startX + seriesIndex * (barWidth + barGap);
                  const y = PADDING.top + PLOT_HEIGHT - barHeight;
                  return (
                    <rect
                      key={series.key}
                      x={x}
                      y={y}
                      width={barWidth}
                      height={Math.max(barHeight, 0)}
                      rx="2"
                      className={series.barClass}
                    />
                  );
                })}
                <text
                  x={centerX}
                  y={HEIGHT - 8}
                  textAnchor="middle"
                  fontSize="10.5"
                  className="fill-ink-500"
                >
                  {point.label}
                </text>
              </g>
            );
          })}
        </svg>

        <ul className="sr-only">
          {data.map((point) => (
            <li key={point.date}>
              {point.label}: {point.businesses} negocios, {point.analyses}{' '}
              análisis, {point.proposals} propuestas.
            </li>
          ))}
        </ul>
      </CardContent>
    </Card>
  );
}
