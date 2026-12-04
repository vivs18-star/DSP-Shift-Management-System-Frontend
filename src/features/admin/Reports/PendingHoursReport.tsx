import { useMemo, useState } from 'react';

import { useGetPendingHoursReport } from '@api/newShift';
import { ROUTES } from '@constant/routesPath';
import CustomDatePicker from '@lib/Common/CustomDatePicker';
import Icon from '@lib/Common/Icon';
import moment from 'moment';
import { useNavigate } from 'react-router-dom';

import { readPendingHoursReport } from '../Dashboard/utils/pendingHoursReport';

type SortColumn =
  | 'dspName'
  | 'totalPendingMinutes'
  | 'queueEvents'
  | 'avgWaitMinutes';
type SortOrder = 'asc' | 'desc';

interface ClientBreakdown {
  clientId: string;
  clientName: string;
  pendingMinutes: number;
  events: number;
}

interface DspBreakdown {
  dspId: string;
  dspName: string;
  totalPendingMinutes: number;
  queueEvents: number;
  avgWaitMinutes: number;
  clientBreakdown?: ClientBreakdown[];
}

const formatHours = (minutes: number) => {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return `${h}h ${m}m`;
};

const parsePickerDate = (date: Date | string): Date | null => {
  if (!date) return null;
  const parsed = date instanceof Date ? date : new Date(date);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
};

const PendingHoursReport = () => {
  const navigate = useNavigate();
  const now = new Date();
  const thirtyDaysAgo = new Date(now);
  thirtyDaysAgo.setDate(now.getDate() - 30);

  const [startDate, setStartDate] = useState<Date | null>(thirtyDaysAgo);
  const [endDate, setEndDate] = useState<Date | null>(now);
  const [expandedDsp, setExpandedDsp] = useState<string | null>(null);
  const [sortColumn, setSortColumn] = useState<SortColumn>(
    'totalPendingMinutes'
  );
  const [sortOrder, setSortOrder] = useState<SortOrder>('desc');

  const startDateParam = startDate
    ? moment(startDate).format('YYYY-MM-DD')
    : '';
  const endDateParam = endDate ? moment(endDate).format('YYYY-MM-DD') : '';

  const { data: rawData, isLoading } = useGetPendingHoursReport(
    startDateParam,
    endDateParam
  );
  const data = readPendingHoursReport(rawData);

  const sortedDspBreakdown = useMemo(() => {
    const rows = [...(data?.dspBreakdown ?? [])].map(
      (dsp): DspBreakdown => ({
        dspId: dsp.dspId,
        dspName: dsp.dspName,
        totalPendingMinutes: dsp.totalPendingMinutes,
        queueEvents: dsp.queueEvents ?? 0,
        avgWaitMinutes: dsp.avgWaitMinutes ?? 0,
        clientBreakdown: dsp.clientBreakdown
      })
    );
    rows.sort((a, b) => {
      let cmp = 0;
      if (sortColumn === 'dspName') {
        cmp = a.dspName.localeCompare(b.dspName);
      } else {
        cmp = a[sortColumn] - b[sortColumn];
      }
      return sortOrder === 'asc' ? cmp : -cmp;
    });
    return rows;
  }, [data?.dspBreakdown, sortColumn, sortOrder]);

  const handleSort = (column: SortColumn) => {
    if (sortColumn === column) {
      setSortOrder((prev) => (prev === 'asc' ? 'desc' : 'asc'));
      return;
    }
    setSortColumn(column);
    setSortOrder(column === 'dspName' ? 'asc' : 'desc');
  };

  const renderSortHeader = (label: string, column: SortColumn) => (
    <button
      type="button"
      onClick={() => handleSort(column)}
      className="inline-flex items-center gap-1.5 text-left uppercase tracking-wider font-semibold hover:text-foreground group text-xs text-muted-foreground transition-colors"
    >
      <span>{label}</span>
      {sortColumn === column ? (
        sortOrder === 'asc' ? (
          <Icon
            name="ascsorting"
            className="text-primary w-3.5 h-3.5 shrink-0 transition-colors"
          />
        ) : (
          <Icon
            name="descsorting"
            className="text-primary w-3.5 h-3.5 shrink-0 transition-colors"
          />
        )
      ) : (
        <Icon
          name="sorting"
          className="text-muted-foreground/45 w-3.5 h-3.5 shrink-0 transition-colors group-hover:text-muted-foreground/80"
        />
      )}
    </button>
  );

  const handleExportCsv = () => {
    if (!data?.dspBreakdown) return;
    const rows = [
      ['DSP Name', 'Total Pending Hours', 'Queue Events', 'Avg Wait Time']
    ];
    for (const dsp of sortedDspBreakdown) {
      rows.push([
        dsp.dspName,
        formatHours(dsp.totalPendingMinutes),
        String(dsp.queueEvents),
        formatHours(dsp.avgWaitMinutes)
      ]);
    }
    const csv = rows.map((r) => r.join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `pending-hours-${startDateParam}-to-${endDateParam}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="p-6">
      <div className="flex justify-between items-center mb-6">
        <div className="flex items-center gap-2.5">
          <Icon
            name="backarrow"
            onClick={() => navigate(ROUTES.ADMIN_REPORTS.path)}
            className="icon-wrapper w-4 h-4 cursor-pointer shrink-0"
          />
          <h1 className="text-xl font-semibold text-foreground">
            Pending Clockin Hours Report
          </h1>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <CustomDatePicker
              selected={startDate}
              onChange={(date) => setStartDate(parsePickerDate(date))}
              placeholderText="Start date"
              dateFormat="MM/dd/yyyy"
              maxDate={endDate || undefined}
              showIcon
              label=""
              parentClassName="w-36 sm:w-40"
            />
            <span className="text-muted-foreground text-sm shrink-0">–</span>
            <CustomDatePicker
              selected={endDate}
              onChange={(date) => setEndDate(parsePickerDate(date))}
              placeholderText="End date"
              dateFormat="MM/dd/yyyy"
              minDate={startDate || undefined}
              maxDate={now}
              showIcon
              label=""
              parentClassName="w-36 sm:w-40"
            />
          </div>
          <button
            type="button"
            onClick={handleExportCsv}
            disabled={!data || data.totalQueueEvents === 0}
            className="bg-primary text-white px-4 py-1.5 rounded-lg text-sm font-medium disabled:opacity-50 disabled:cursor-not-allowed"
          >
            Export CSV
          </button>
        </div>
      </div>

      {isLoading ? (
        <div className="text-center py-12 text-muted-foreground">
          Loading...
        </div>
      ) : !data || data.totalQueueEvents === 0 ? (
        <div className="text-center py-12 text-muted-foreground">
          No pending hours in this date range.
        </div>
      ) : (
        <>
          <div className="grid grid-cols-3 gap-4 mb-6">
            <div className="bg-card border border-border rounded-lg p-4 text-center">
              <div className="text-2xl font-bold text-amber-700">
                {data.totalPendingHours?.toFixed(1)}h
              </div>
              <div className="text-xs text-muted-foreground mt-1">
                Total Pending Hours
              </div>
            </div>
            <div className="bg-card border border-border rounded-lg p-4 text-center">
              <div className="text-2xl font-bold text-foreground">
                {data.dspsAffected}
              </div>
              <div className="text-xs text-muted-foreground mt-1">
                DSPs Affected
              </div>
            </div>
            <div className="bg-card border border-border rounded-lg p-4 text-center">
              <div className="text-2xl font-bold text-foreground">
                {data.totalQueueEvents}
              </div>
              <div className="text-xs text-muted-foreground mt-1">
                Total Queue Events
              </div>
            </div>
          </div>

          <div className="bg-card border border-border rounded-lg overflow-hidden">
            <div className="grid grid-cols-4 gap-4 px-4 py-3 bg-muted text-xs text-muted-foreground">
              <div>{renderSortHeader('DSP Name', 'dspName')}</div>
              <div>
                {renderSortHeader('Total Pending Hours', 'totalPendingMinutes')}
              </div>
              <div>{renderSortHeader('Queue Events', 'queueEvents')}</div>
              <div>{renderSortHeader('Avg Wait', 'avgWaitMinutes')}</div>
            </div>
            {sortedDspBreakdown.map((dsp) => (
              <div key={dsp.dspId}>
                <button
                  type="button"
                  onClick={() =>
                    setExpandedDsp(expandedDsp === dsp.dspId ? null : dsp.dspId)
                  }
                  className="w-full grid grid-cols-4 gap-4 px-4 py-3 border-t border-border text-sm items-center hover:bg-muted/30"
                >
                  <div className="font-medium text-foreground text-left flex items-center gap-2">
                    <span className="text-xs text-primary">
                      {expandedDsp === dsp.dspId ? '▼' : '▶'}
                    </span>
                    {dsp.dspName}
                  </div>
                  <div className="font-semibold text-amber-700 text-left">
                    {formatHours(dsp.totalPendingMinutes)}
                  </div>
                  <div className="text-left">{dsp.queueEvents}</div>
                  <div className="text-left">
                    {formatHours(dsp.avgWaitMinutes)}
                  </div>
                </button>
                {expandedDsp === dsp.dspId && (
                  <div className="bg-muted/20 px-4 py-2">
                    {dsp.clientBreakdown?.map((client) => (
                      <div
                        key={client.clientId}
                        className="grid grid-cols-4 gap-4 py-1.5 pl-6 text-xs border-t border-muted"
                      >
                        <div className="text-muted-foreground">
                          {client.clientName}
                        </div>
                        <div>{formatHours(client.pendingMinutes)}</div>
                        <div>{client.events}</div>
                        <div>—</div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            ))}
          </div>
        </>
      )}
    </div>
  );
};

export default PendingHoursReport;
