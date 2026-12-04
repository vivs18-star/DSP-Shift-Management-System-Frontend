import { toDailySeries } from '../../lib/pivot';
import SummaryTable from '../SummaryTable';
import UsageChart from '../UsageChart';

import type { LlmUsageDashboard } from '../../types';

export const FeaturesTab = ({
  dashboard,
  emptyMessage
}: {
  dashboard: LlmUsageDashboard;
  emptyMessage: string;
}) => {
  if (dashboard.byFeature.length === 0) {
    return (
      <p className="py-10 text-center text-sm text-muted-foreground">
        {emptyMessage}
      </p>
    );
  }

  const categories = dashboard.byFeature.map((row) => row.featureLabel);
  const dailyByFeature = toDailySeries(
    dashboard.dailyTokensByFeature,
    'totalTokens'
  );

  return (
    <div className="flex flex-col gap-4">
      <SummaryTable
        title="Per-feature metrics"
        rows={dashboard.byFeature}
        labelHeader="Feature"
        getLabel={(row) => row.featureLabel}
        getSubLabel={(row) => `${row.featureArea} · ${row.feature}`}
        emptyMessage={emptyMessage}
      />
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
        <UsageChart
          title="Total tokens by feature"
          chartType="column"
          categories={categories}
          series={[
            {
              name: 'Total tokens',
              data: dashboard.byFeature.map((row) => row.totalTokens)
            }
          ]}
          emptyMessage={emptyMessage}
        />
        <UsageChart
          title="Avg tokens per call"
          chartType="column"
          categories={categories}
          series={[
            {
              name: 'Avg tokens/call',
              data: dashboard.byFeature.map((row) => row.avgTokensPerCall)
            }
          ]}
          emptyMessage={emptyMessage}
        />
      </div>
      <UsageChart
        title="Tokens per day by feature"
        chartType="line"
        categories={dailyByFeature.categories}
        series={dailyByFeature.series}
        emptyMessage={emptyMessage}
      />
      <UsageChart
        title="Input vs output tokens by feature"
        chartType="column"
        categories={categories}
        series={[
          {
            name: 'Input tokens',
            data: dashboard.byFeature.map((row) => row.inputTokens)
          },
          {
            name: 'Output tokens',
            data: dashboard.byFeature.map((row) => row.outputTokens)
          }
        ]}
        emptyMessage={emptyMessage}
      />
    </div>
  );
};

export default FeaturesTab;
