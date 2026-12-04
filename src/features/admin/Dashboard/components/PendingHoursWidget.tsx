import { useState } from 'react';

import { useGetPendingHoursReport } from '@api/newShift';
import { ROUTES } from '@constant/routesPath';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';

import { readPendingHoursReport } from '../utils/pendingHoursReport';

type DateRange = '7d' | '30d';

const PendingHoursWidget = () => {
  const navigate = useNavigate();
  const { t } = useTranslation('dashboard');
  const [range, setRange] = useState<DateRange>('7d');

  const now = new Date();
  const startDate = new Date(now);
  startDate.setDate(now.getDate() - (range === '7d' ? 7 : 30));

  const { data: rawData } = useGetPendingHoursReport(
    startDate.toISOString().split('T')[0],
    now.toISOString().split('T')[0]
  );
  const data = readPendingHoursReport(rawData);

  const [expandedDsp, setExpandedDsp] = useState<string | null>(null);

  if (!data || data.totalQueueEvents === 0) return null;

  const formatHours = (minutes: number) => {
    const h = Math.floor(minutes / 60);
    const m = minutes % 60;
    return `${h}h ${m}m`;
  };

  const dayCount = range === '7d' ? '7' : '30';

  return (
    <div className="bg-card rounded-xl border border-border p-5">
      <div className="flex justify-between items-center mb-4">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 bg-amber-100 rounded-lg flex items-center justify-center text-amber-600">
            ⏳
          </div>
          <div>
            <h3 className="text-sm font-semibold text-foreground">
              {t('pendingHours.title')}
            </h3>
            <span className="text-xs text-muted-foreground">
              {t('pendingHours.lastDays', { count: dayCount })}
            </span>
          </div>
        </div>
        <div className="flex gap-1">
          {(['7d', '30d'] as DateRange[]).map((r) => (
            <button
              key={r}
              onClick={() => setRange(r)}
              type="button"
              className={`px-2.5 py-1 rounded text-xs ${
                range === r
                  ? 'bg-primary text-white'
                  : 'bg-muted text-muted-foreground'
              }`}
            >
              {r}
            </button>
          ))}
        </div>
      </div>

      <div className="bg-amber-50 rounded-lg px-4 py-3 mb-4 flex justify-between items-center">
        <span className="text-sm font-medium text-amber-800">
          {t('pendingHours.totalPending')}
        </span>
        <span className="text-xl font-bold text-amber-800">
          {data.totalPendingHours?.toFixed(1)}h
        </span>
      </div>

      <div className="text-xs text-muted-foreground uppercase tracking-wider mb-2">
        {t('pendingHours.perDsp')}
      </div>
      <div className="space-y-2">
        {data.dspBreakdown?.map((dsp) => (
          <div
            key={dsp.dspId}
            className="border border-border rounded-lg overflow-hidden"
          >
            <button
              onClick={() =>
                setExpandedDsp(expandedDsp === dsp.dspId ? null : dsp.dspId)
              }
              type="button"
              className="w-full flex justify-between items-center px-3 py-2.5 hover:bg-muted/50"
            >
              <div className="flex items-center gap-2">
                <span className="text-xs text-primary">
                  {expandedDsp === dsp.dspId ? '▼' : '▶'}
                </span>
                <span className="text-sm font-medium text-foreground">
                  {dsp.dspName}
                </span>
              </div>
              <span className="text-sm font-semibold text-amber-800">
                {formatHours(dsp.totalPendingMinutes)}
              </span>
            </button>
            {expandedDsp === dsp.dspId && (
              <div className="px-3 pb-2.5 bg-card">
                {dsp.clientBreakdown?.map((client) => (
                  <div
                    key={client.clientId}
                    className="flex justify-between py-1.5 pl-6 border-t border-muted text-xs"
                  >
                    <span className="text-muted-foreground">
                      {client.clientName}
                    </span>
                    <span className="text-foreground font-medium">
                      {formatHours(client.pendingMinutes)}{' '}
                      <span className="text-muted-foreground font-normal">
                        ({t('pendingHours.shifts', { count: client.events })})
                      </span>
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        ))}
      </div>

      <div className="text-center mt-4">
        <button
          onClick={() => navigate(ROUTES.ADMIN_PENDING_HOURS_REPORT.path)}
          type="button"
          className="text-xs text-primary font-medium underline"
        >
          {t('pendingHours.viewFullReport')}
        </button>
      </div>
    </div>
  );
};

export default PendingHoursWidget;
