import { Suspense, lazy, useEffect, useMemo, useState } from 'react';

import { hasUsageChartData } from '../lib/usageChartData';

import type { Options } from 'highcharts';

const HighchartsReact = lazy(() => import('highcharts-react-official'));

const CHART_UNAVAILABLE_MESSAGE = 'Chart failed to load.';

type HighchartsModule = typeof import('highcharts');

let highchartsPromise: Promise<HighchartsModule> | null = null;

const loadHighcharts = () => {
  if (!highchartsPromise) {
    highchartsPromise = import('highcharts');
  }
  return highchartsPromise;
};

export type UsageChartSeries = { name: string; data: number[] };
export type UsageChartType = 'area' | 'column' | 'line';

const ChartFallback = () => (
  <div className="flex h-48 items-center justify-center text-sm text-muted-foreground">
    Loading chart…
  </div>
);

export interface UsageChartProps {
  title: string;
  chartType: UsageChartType;
  categories: string[];
  series: UsageChartSeries[];
  height?: number;
  stacked?: boolean;
  emptyMessage?: string;
}

export const UsageChart = ({
  title,
  chartType,
  categories,
  series,
  height = 280,
  stacked = false,
  emptyMessage = 'No data for this chart.'
}: UsageChartProps) => {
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

  const hasData = hasUsageChartData(categories, series);

  const options = useMemo<Options | null>(() => {
    if (!hasData) return null;
    return {
      chart: { type: chartType, backgroundColor: 'transparent', height },
      title: { text: undefined },
      credits: { enabled: false },
      xAxis: {
        categories,
        lineColor: 'var(--aa-card-border)',
        tickColor: 'var(--aa-card-border)'
      },
      yAxis: {
        title: { text: undefined },
        gridLineColor: 'var(--aa-chart-grid)'
      },
      legend: { enabled: series.length > 1 },
      tooltip: { shared: series.length > 1 },
      plotOptions: {
        area: {
          stacking: stacked ? 'normal' : undefined,
          marker: { enabled: false }
        },
        column: {
          stacking: stacked ? 'normal' : undefined,
          borderRadius: 4
        },
        line: { marker: { radius: 3 } }
      },
      series: series.map((s) => ({
        type: chartType,
        name: s.name,
        data: s.data
      })) as Options['series']
    };
  }, [categories, chartType, hasData, height, series, stacked]);

  return (
    <section className="rounded-xl border border-aa-card-border bg-aa-card px-4 py-4 shadow-[var(--aa-card-shadow)]">
      <h3 className="mb-3 text-sm font-semibold text-foreground">{title}</h3>
      {!hasData || !options ? (
        <p className="py-6 text-center text-sm text-muted-foreground">
          {emptyMessage}
        </p>
      ) : loadError ? (
        <p className="py-6 text-center text-sm text-muted-foreground">
          {CHART_UNAVAILABLE_MESSAGE}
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

export default UsageChart;
