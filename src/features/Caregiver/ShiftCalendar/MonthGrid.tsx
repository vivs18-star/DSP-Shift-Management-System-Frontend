import clsx from 'clsx';
import { useTranslation } from 'react-i18next';

import { isPastCalendarDay } from './calendarDayUtils';
import CalendarShiftChip from './CalendarShiftChip';
import { getWeekdayLabels, isSameCalendarDay } from './shiftCalendarUtils';

import type { MyShiftVisit } from '@features/Caregiver/MyShift/myShiftHubTypes';

/**
 * Seven equal, shrinkable columns (`repeat(7, minmax(0, 1fr))`) so the whole
 * week fits a phone viewport without sideways scrolling.
 */
export const MONTH_GRID_COLUMNS_CLASS = 'grid-cols-[repeat(7,minmax(0,1fr))]';

export default function MonthGrid({
  dates,
  monthDate,
  selectedDate,
  selectedVisitId,
  visitsByDay,
  onSelectDate,
  onSelectVisit
}: {
  dates: Date[];
  monthDate: Date;
  selectedDate: Date;
  selectedVisitId: string | null;
  visitsByDay: Record<string, MyShiftVisit[]>;
  onSelectDate: (date: Date) => void;
  onSelectVisit: (visit: MyShiftVisit) => void;
}) {
  const { t } = useTranslation('dsp');
  const today = new Date();

  return (
    <div className="w-full min-w-0" data-testid="month-grid">
      <div
        className={clsx(
          'grid w-full border-b border-b-mediumDarkBorder border-l-[1px] border-l-mediumDarkBorder dark:border-l-base200 ml-[-1px] md:ml-0 dark:border-b-base200',
          MONTH_GRID_COLUMNS_CLASS
        )}
        data-testid="month-grid-weekdays"
      >
        {getWeekdayLabels().map((label) => (
          <div
            key={label}
            className="min-w-0 min-h-[40px] px-0.5 py-2 text-center text-[11px] font-medium text-grey500 flex items-center justify-center border-r border-r-mediumDarkBorder overflow-hidden md:min-h-[50px] md:px-2 md:py-3 md:text-[12px] dark:border-r-base200"
          >
            <span className="truncate">{label}</span>
          </div>
        ))}
      </div>

      <div
        className={clsx(
          'grid w-full rounded-b-[10px] overflow-hidden border-l border-l-mediumDarkBorder dark:border-l-base200 ml-[-1px] md:ml-0',
          MONTH_GRID_COLUMNS_CLASS
        )}
        data-testid="month-grid-days"
      >
        {dates.map((date) => {
          const key = date.toISOString();
          const dayVisits = visitsByDay[key] ?? [];
          const outsideMonth = date.getMonth() !== monthDate.getMonth();
          const isSelected = isSameCalendarDay(date, selectedDate);
          const isToday = isSameCalendarDay(date, today);
          const isPast = isPastCalendarDay(date, today);

          return (
            <div
              key={key}
              className={clsx(
                'min-w-0 overflow-hidden min-h-[90px] border-b border-r border-mediumDarkBorder p-1 last:rounded-br-[10px] md:min-h-[120px] md:p-2 dark:border-base200',
                outsideMonth && 'bg-muted/15'
              )}
            >
              <button
                type="button"
                onClick={() => onSelectDate(date)}
                className={clsx(
                  'mb-1 flex size-[24px] items-center justify-center rounded-full text-[12px] md:mb-2 md:size-[26px] md:text-[14px]',
                  isSelected
                    ? 'bg-dsp-cta text-on-brand'
                    : isToday
                      ? 'text-dsp-link'
                      : isPast || outsideMonth
                        ? 'text-grey400'
                        : 'text-grey500 hover:bg-grey100 dark:hover:bg-base500'
                )}
              >
                {date.getDate()}
              </button>
              <div className="min-w-0 space-y-1">
                {dayVisits.slice(0, 2).map((visit) => (
                  <CalendarShiftChip
                    key={String(visit.id)}
                    visit={visit}
                    isSelected={String(visit.id) === selectedVisitId}
                    muted={isPast}
                    compact
                    onSelect={() => {
                      onSelectDate(date);
                      onSelectVisit(visit);
                    }}
                  />
                ))}
                {dayVisits.length > 2 ? (
                  <p className="truncate px-1 text-[10px] text-dsp-link cursor-pointer hover:underline">
                    {t('calendar.moreShifts', {
                      count: dayVisits.length - 2
                    })}
                  </p>
                ) : null}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
