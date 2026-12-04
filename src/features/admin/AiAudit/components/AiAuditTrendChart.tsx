import {
  Suspense,
  lazy,
  useEffect,
  useMemo,
  useState,
  type ReactNode
} from 'react';

import { toTrendSeries } from '../lib/format';

import type { AiAuditTrendPoint } from '../types';
import type { Options } from 'highcharts';

const HighchartsReact = lazy(() => import('highcharts-react-official'));

type HighchartsModule = typeof import('highcharts');

let highchartsPromise: Promise<HighchartsModule> | null = null;

const loadHighcharts = () => {
  if (!highchartsPromise) {
    highchartsPromise = import('highcharts');
  }
  return highchartsPromise;
};

const ChartFallback = () => (
  <div className="flex h-48 items-center justify-center text-sm text-muted-foreground">
    Loading chart…
  </div>
);

export interface AiAuditTrendChartProps {
  title: string;
  points: AiAuditTrendPoint[] | undefined;
  isLoading?: boolean;
  isError?: boolean;
  height?: number;
  emptyMessage?: string;
  /** Rendered next to the title (e.g. a period / category selector). */
  actions?: ReactNode;
}

/** Accuracy line (left axis, %) over false positive / negative columns (right axis). */
export const AiAuditTrendChart = ({
  title,
  points,
  isLoading = false,
  isError = false,
  height = 280,
  emptyMessage = 'No completed audits yet to chart.',
  actions
}: AiAuditTrendChartProps) => {
  const [HC, setHC] = useState<HighchartsModule | null>(null);
  const [loadError, setLoadError] = useState(false);

  useEffect(() => {
    let active = true;
    void loadHighcharts()
      .then((mod) => {
        if (active) setHC(mod);
      })
      .catch(() => {
        if (active) setLoadError(true);
      });
    return () => {
      active = false;
    };
  }, []);

  const trend = useMemo(() => toTrendSeries(points), [points]);

  const options = useMemo<Options | null>(() => {
    if (!trend.hasData) return null;
    return {
      chart: { backgroundColor: 'transparent', height },
      title: { text: undefined },
      credits: { enabled: false },
      xAxis: {
        categories: trend.categories,
        lineColor: 'var(--aa-card-border)',
        tickColor: 'var(--aa-card-border)'
      },
      yAxis: [
        {
          title: { text: 'Accuracy (%)' },
          min: 0,
          max: 100,
          gridLineColor: 'var(--aa-chart-grid)'
        },
        {
          title: { text: 'Cases' },
          min: 0,
          allowDecimals: false,
          opposite: true,
          gridLineWidth: 0
        }
      ],
      legend: { enabled: true },
      tooltip: { shared: true },
      plotOptions: {
        column: { borderRadius: 4 },
        line: { marker: { radius: 3 }, connectNulls: false }
      },
      series: [
        {
          type: 'column',
          name: 'False positives',
          yAxis: 1,
          data: trend.falsePositives
        },
        {
          type: 'column',
          name: 'False negatives',
          yAxis: 1,
          data: trend.falseNegatives
        },
        {
          type: 'line',
          name: 'Accuracy',
          yAxis: 0,
          data: trend.accuracy,
          tooltip: { valueSuffix: '%' }
        }
      ] as Options['series']
    };
  }, [height, trend]);

  return (
    <section className="rounded-xl border border-aa-card-border bg-aa-card px-4 py-4 shadow-[var(--aa-card-shadow)]">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
        <h3 className="text-sm font-semibold text-foreground">{title}</h3>
        {actions}
      </div>
      {isLoading ? (
        <ChartFallback />
      ) : isError ? (
        <p className="py-6 text-center text-sm text-muted-foreground">
          Unable to load the accuracy trend.
        </p>
      ) : !options ? (
        <p className="py-6 text-center text-sm text-muted-foreground">
          {emptyMessage}
        </p>
      ) : loadError ? (
        <p className="py-6 text-center text-sm text-muted-foreground">
          Chart failed to load.
        </p>
      ) : !HC ? (
        <ChartFallback />
      ) : (
        <Suspense fallback={<ChartFallback />}>
          <HighchartsReact
            highcharts={HC}
            options={options}
            containerProps={{ style: { height, width: '100%' } }}
          />
        </Suspense>
      )}
    </section>
  );
};

export default AiAuditTrendChart;
