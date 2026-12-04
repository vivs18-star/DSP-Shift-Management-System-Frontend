import { fmtInt, fmtPct } from '../../lib/format';
import SummaryTable from '../SummaryTable';
import UsageChart from '../UsageChart';

import type { LlmUsageDashboard } from '../../types';

export const MODELS_COST_CAPTION =
  'Costs are estimates from the AI service pricing registry, not provider-billed amounts. Empty cost means no verified rate is registered for that model.';

export const ModelsTab = ({
  dashboard,
  emptyMessage
}: {
  dashboard: LlmUsageDashboard;
  emptyMessage: string;
}) => {
  if (dashboard.byModel.length === 0) {
    return (
      <p className="py-10 text-center text-sm text-muted-foreground">
        {emptyMessage}
      </p>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      <SummaryTable
        title="Usage by model"
        rows={dashboard.byModel}
        labelHeader="Model"
        getLabel={(row) => row.modelId}
        getSubLabel={(row) => row.provider}
        extraHeaders={[
          'Cache read tokens',
          'Cache write tokens',
          'Priced calls'
        ]}
        renderExtra={(row) => [
          fmtInt(row.cacheReadTokens),
          fmtInt(row.cacheWriteTokens),
          fmtPct(row.pricedCallsPct)
        ]}
        emptyMessage={emptyMessage}
      />
      <UsageChart
        title="Input vs output tokens by model"
        chartType="column"
        categories={dashboard.byModel.map((row) => row.modelId)}
        series={[
          {
            name: 'Input tokens',
            data: dashboard.byModel.map((row) => row.inputTokens)
          },
          {
            name: 'Output tokens',
            data: dashboard.byModel.map((row) => row.outputTokens)
          }
        ]}
        emptyMessage={emptyMessage}
      />
      <p className="text-xs text-muted-foreground">{MODELS_COST_CAPTION}</p>
    </div>
  );
};

export default ModelsTab;
