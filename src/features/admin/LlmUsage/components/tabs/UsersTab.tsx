import SummaryTable from '../SummaryTable';
import UsageChart from '../UsageChart';

import type { LlmUsageDashboard } from '../../types';

export const UsersTab = ({
  dashboard,
  emptyMessage
}: {
  dashboard: LlmUsageDashboard;
  emptyMessage: string;
}) => {
  if (dashboard.byUser.length === 0) {
    return (
      <p className="py-10 text-center text-sm text-muted-foreground">
        {emptyMessage}
      </p>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      <SummaryTable
        title="Usage by user"
        rows={dashboard.byUser}
        labelHeader="User"
        getLabel={(row) => row.userLabel}
        getSubLabel={(row) => row.userId ?? undefined}
        emptyMessage={emptyMessage}
      />
      <UsageChart
        title="Total tokens by user"
        chartType="column"
        categories={dashboard.byUser.map((row) => row.userLabel)}
        series={[
          {
            name: 'Total tokens',
            data: dashboard.byUser.map((row) => row.totalTokens)
          }
        ]}
        emptyMessage={emptyMessage}
      />
    </div>
  );
};

export default UsersTab;
