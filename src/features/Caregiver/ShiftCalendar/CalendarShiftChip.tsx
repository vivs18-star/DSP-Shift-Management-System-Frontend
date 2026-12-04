import clsx from 'clsx';

import { formatShiftTimeRange, getVisitClientName } from './shiftCalendarUtils';

import type { MyShiftVisit } from '@features/Caregiver/MyShift/myShiftHubTypes';

export default function CalendarShiftChip({
  visit,
  isSelected,
  onSelect,
  muted = false,
  compact = false
}: {
  visit: MyShiftVisit;
  isSelected: boolean;
  onSelect: () => void;
  muted?: boolean;
  /** Tighter padding and no status dot on small screens (month grid cells). */
  compact?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={onSelect}
      className={clsx(
        'calendarEventBox block w-full min-w-0 max-w-full overflow-hidden cursor-pointer rounded-[8px] text-left transition-colors',
        compact ? 'px-1 py-1 md:px-2 md:py-1.5' : 'px-2 py-1.5',
        isSelected
          ? 'bg-grey100 border border-brand200 border-l-[3px] border-l-brand200 dark:bg-base500'
          : 'bg-grey100 border border-transparent border-l-[3px] border-l-brand200 dark:bg-base500',
        muted && 'opacity-55'
      )}
    >
      <div
        className={clsx(
          'flex min-w-0 items-start',
          compact ? 'gap-1 md:gap-1.5' : 'gap-1.5'
        )}
      >
        <span
          className={clsx(
            'size-[6px] rounded-full bg-dsp-cta shrink-0 relative top-[2px]',
            compact ? 'hidden md:inline-block' : 'inline-block'
          )}
        />
        <div className="min-w-0 flex-1">
          <p className="truncate text-[10px] font-light leading-tight text-grey500">
            {formatShiftTimeRange(visit)}
          </p>
          <p className="truncate text-[10px] font-medium leading-tight text-grey500">
            {getVisitClientName(visit)}
          </p>
        </div>
      </div>
    </button>
  );
}
