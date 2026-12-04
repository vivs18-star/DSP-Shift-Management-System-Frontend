import clsx from 'clsx';
import { useTranslation } from 'react-i18next';

import {
  formatShiftTimeRange,
  getShiftStatusLabel,
  getVisitClientName
} from './shiftCalendarUtils';

import type { MyShiftVisit } from '@features/Caregiver/MyShift/myShiftHubTypes';

/**
 * Every entry of the selected day's calendar cell, listed in the Shift Details
 * panel so the panel always agrees with the cell (including "+N more" entries
 * and several drafts for the same client without a time). Each row selects the
 * shift whose details are shown below it.
 */
export default function DayShiftList({
  visits,
  selectedVisitId,
  onSelectVisit
}: {
  visits: MyShiftVisit[];
  selectedVisitId: string | null;
  onSelectVisit: (visit: MyShiftVisit) => void;
}) {
  const { t } = useTranslation('dsp');

  if (visits.length === 0) return null;

  return (
    <div className="mt-[16px]">
      <p className="text-[12px] font-semibold text-grey400 mb-[8px]">
        {t('calendar.shiftsOnDay', { count: visits.length })}
      </p>
      <ul
        className="space-y-1 max-h-[220px] overflow-y-auto"
        data-testid="shift-details-entries"
      >
        {visits.map((visit, index) => {
          const id = String(visit.id);
          const isSelected = id === selectedVisitId;
          return (
            <li key={`${id}-${index}`}>
              <button
                type="button"
                aria-pressed={isSelected}
                onClick={() => onSelectVisit(visit)}
                className={clsx(
                  'flex w-full min-w-0 cursor-pointer items-center justify-between gap-2 rounded-[8px] border-l-[3px] border-l-brand200 bg-grey100 px-2 py-1.5 text-left dark:bg-base500',
                  isSelected
                    ? 'border border-brand200'
                    : 'border border-transparent'
                )}
              >
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[10px] font-light leading-tight text-grey500">
                    {formatShiftTimeRange(visit)}
                  </span>
                  <span className="block truncate text-[12px] font-medium leading-tight text-grey500">
                    {getVisitClientName(visit)}
                  </span>
                </span>
                <span className="shrink-0 text-[10px] leading-[10px] font-semibold text-dsp-link bg-dsp-cta/10 rounded-[5px] px-2 py-1.5">
                  {getShiftStatusLabel(visit)}
                </span>
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
