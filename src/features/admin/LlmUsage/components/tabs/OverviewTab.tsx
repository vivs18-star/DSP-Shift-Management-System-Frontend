import { toDailySeries } from '../../lib/pivot';
import SummaryTable from '../SummaryTable';
import UsageChart from '../UsageChart';

import type { LlmUsageDashboard } from '../../types';

export const OverviewTab = ({
  dashboard,
  emptyMessage
}: {
  dashboard: LlmUsageDashboard;
  emptyMessage: string;
}) => {
  if (
    dashboard.byFeatureArea.length === 0 &&
    dashboard.dailyTokensByArea.length === 0 &&
    dashboard.dailyCallsByStatus.length === 0
  ) {
    return (
      <p className="py-10 text-center text-sm text-muted-foreground">
        {emptyMessage}
      </p>
    );
  }

  const tokensByArea = toDailySeries(
    dashboard.dailyTokensByArea,
    'totalTokens'
  );
  const callsByStatus = toDailySeries(dashboard.dailyCallsByStatus, 'calls');

  return (
    <div className="flex flex-col gap-4">
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
        <UsageChart
          title="Tokens per day by feature area"
          chartType="area"
          stacked
          categories={tokensByArea.categories}
          series={tokensByArea.series}
          emptyMessage={emptyMessage}
        />
        <UsageChart
          title="Tokens by feature area"
          chartType="column"
          categories={dashboard.byFeatureArea.map((row) => row.featureArea)}
          series={[
            {
              name: 'Total tokens',
              data: dashboard.byFeatureArea.map((row) => row.totalTokens)
            }
          ]}
          emptyMessage={emptyMessage}
        />
      </div>
      <SummaryTable
        title="Feature area summary"
        rows={dashboard.byFeatureArea}
        labelHeader="Feature area"
        getLabel={(row) => row.featureArea}
        emptyMessage={emptyMessage}
      />
      <UsageChart
        title="Calls per day by status"
        chartType="column"
        stacked
        categories={callsByStatus.categories}
        series={callsByStatus.series}
        emptyMessage={emptyMessage}
      />
    </div>
  );
};

export default OverviewTab;
