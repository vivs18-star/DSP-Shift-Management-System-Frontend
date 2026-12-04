import { useState, type KeyboardEvent } from 'react';

import Tooltip from '@lib/Common/Tooltip';
import clsx from 'clsx';
import {
  addDays,
  endOfMonth,
  endOfWeek,
  format,
  isSameDay,
  isSameMonth,
  isToday,
  startOfMonth,
  startOfWeek
} from 'date-fns';
import { useTranslation } from 'react-i18next';

import {
  isPastDate,
  formatShiftTimeRange,
  normalizeOccurrenceDateKey
} from '../utils/dateHelpers';
import { shiftSchedulingTokens } from '../utils/shiftSchedulingTokens';

import ShiftEventCard from './ShiftEventCard';

import type { SchedulingScopeMode } from '../types';
import type { CalendarEventDTO } from '@api/types/shiftSchedule.dto';

const WEEKDAY_KEYS = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'] as const;

type Props = {
  cursorDate: Date;
  viewMode: 'month' | 'week' | 'list';
  displayMode: SchedulingScopeMode;
  events: CalendarEventDTO[];
  selectedDate: Date | null;
  onSelectDate: (date: Date, isCardClick?: boolean) => void;
  onSelectEvent: (event: CalendarEventDTO) => void;
};

function eventsForDate(
  events: CalendarEventDTO[],
  date: Date
): CalendarEventDTO[] {
  const key = format(date, 'yyyy-MM-dd');
  return (events ?? []).filter(
    (event) => normalizeOccurrenceDateKey(event.occurrenceDate) === key
  );
}

function handleCellKeyDown(
  event: KeyboardEvent<HTMLDivElement>,
  onSelect: () => void
) {
  if (event.key === 'Enter' || event.key === ' ') {
    event.preventDefault();
    onSelect();
  }
}

export default function ScheduleCalendar({
  cursorDate,
  viewMode,
  displayMode,
  events,
  selectedDate,
  onSelectDate,
  onSelectEvent
}: Props) {
  const { t } = useTranslation('shiftScheduling');
  const [hoveredDate, setHoveredDate] = useState<string | null>(null);
  if (viewMode === 'list') {
    const sorted = [...(events ?? [])].sort((a, b) =>
      a.occurrenceDate.localeCompare(b.occurrenceDate)
    );
    return (
      <div className={shiftSchedulingTokens.listSurface}>
        <div className={shiftSchedulingTokens.listScroll}>
          <div className="flex flex-col gap-3.5">
            {sorted.length === 0 ? (
              <p className="py-8 text-center text-sm text-muted-foreground">
                {t('calendarToolbar.noShiftsInRange')}
              </p>
            ) : (
              sorted.map((event) => (
                <ShiftEventCard
                  key={event.id}
                  event={event}
                  displayMode={displayMode}
                  showDate
                  onClick={() => {
                    onSelectDate(
                      new Date(`${event.occurrenceDate}T12:00:00`),
                      true
                    );
                    onSelectEvent(event);
                  }}
                />
              ))
            )}
          </div>
        </div>
      </div>
    );
  }

  const monthStart = startOfMonth(cursorDate);
  const gridStart =
    viewMode === 'week' ? startOfWeek(cursorDate) : startOfWeek(monthStart);
  const gridEnd =
    viewMode === 'week'
      ? endOfWeek(cursorDate)
      : endOfWeek(endOfMonth(cursorDate));

  const days: Date[] = [];
  let day = gridStart;
  while (day <= gridEnd) {
    days.push(day);
    day = addDays(day, 1);
  }

  const weekCount = days.length / 7;

  return (
    <div className={shiftSchedulingTokens.calendarSurface}>
      <div className={shiftSchedulingTokens.calendarHeader}>
        {WEEKDAY_KEYS.map((d) => (
          <div key={d} className="py-2">
            {t(`calendarToolbar.weekdays.${d}`)}
          </div>
        ))}
      </div>
      <div
        className={shiftSchedulingTokens.calendarGrid}
        style={{
          gridTemplateRows: `repeat(${weekCount}, minmax(0, 1fr))`
        }}
      >
        {days.map((cellDate) => {
          const dayEvents = eventsForDate(events, cellDate);
          const inMonth = isSameMonth(cellDate, cursorDate);
          const selected = selectedDate && isSameDay(cellDate, selectedDate);
          const past = isPastDate(cellDate);
          const today = isToday(cellDate);

          const renderTooltipContent = () => (
            <div className="flex flex-col gap-2 p-1">
              <p className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider">
                Scheduled Shifts
              </p>
              <div className="flex flex-col gap-1.5 divide-y divide-border/60">
                {dayEvents.map((ev, index) => {
                  const timeLabel = formatShiftTimeRange(
                    ev.start,
                    ev.end,
                    t('common.nextDaySuffix')
                  );
                  const slots = ev.slots ?? [];
                  const primarySlot =
                    slots.find((s) => s.slotOrder === 1) ?? slots[0];
                  const secondarySlot = slots.find((s) => s.slotOrder === 2);
                  const dspText =
                    ev.isTwoToOne && primarySlot
                      ? `1: ${primarySlot.dspName}${secondarySlot ? ` · 2: ${secondarySlot.dspName}` : ''}`
                      : (primarySlot?.dspName ?? 'Unassigned');

                  return (
                    <div
                      key={ev.id}
                      className={clsx(
                        'text-left text-xs text-foreground font-medium',
                        index > 0 && 'pt-1.5'
                      )}
                    >
                      <div className="text-primary font-semibold">
                        {timeLabel}
                      </div>
                      <div className="text-muted-foreground text-[11px] mt-0.5">
                        {dspText}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          );

          const isHovered = hoveredDate === cellDate.toISOString();

          const cellContent = (
            <div
              key={cellDate.toISOString()}
              role="button"
              tabIndex={0}
              onMouseEnter={() => setHoveredDate(cellDate.toISOString())}
              onMouseLeave={() => setHoveredDate(null)}
              onClick={() => onSelectDate(cellDate, false)}
              onKeyDown={(e) =>
                handleCellKeyDown(e, () => onSelectDate(cellDate, false))
              }
              className={clsx(
                shiftSchedulingTokens.calendarCell,
                weekCount >= 6 ? '!p-1 sm:!p-1' : '',
                !inMonth &&
                  viewMode === 'month' &&
                  shiftSchedulingTokens.calendarCellMuted,
                past && shiftSchedulingTokens.calendarCellPast,
                today && !selected && shiftSchedulingTokens.calendarCellToday,
                selected && shiftSchedulingTokens.calendarCellSelected
              )}
              aria-label={format(cellDate, 'EEEE, MMMM d, yyyy')}
              aria-pressed={Boolean(selected)}
            >
              <div className="pointer-events-none flex w-full shrink-0 justify-start">
                {today ? (
                  <span
                    className={clsx(
                      shiftSchedulingTokens.todayCircle,
                      weekCount >= 6 && '!h-5 !w-5 !text-[11px]'
                    )}
                  >
                    {format(cellDate, 'd')}
                  </span>
                ) : (
                  <span
                    className={clsx(
                      'px-0.5 text-xs font-medium sm:text-sm',
                      weekCount >= 6 && '!text-xs',
                      selected && 'font-semibold text-primary',
                      !selected && past && 'text-muted-foreground',
                      !selected && !past && 'text-foreground'
                    )}
                  >
                    {format(cellDate, 'd')}
                  </span>
                )}
              </div>
              <div
                className={clsx(
                  shiftSchedulingTokens.calendarEvents,
                  weekCount >= 6 && '!mt-0.5 !gap-0.5'
                )}
              >
                {dayEvents.slice(0, 2).map((ev) => (
                  <ShiftEventCard
                    key={ev.id}
                    event={ev}
                    displayMode={displayMode}
                    compact
                    onClick={(e) => {
                      e.stopPropagation();
                      onSelectDate(cellDate, true);
                      onSelectEvent(ev);
                    }}
                  />
                ))}
                {dayEvents.length > 2 ? (
                  <span className="pointer-events-none mt-0.5 shrink-0 text-[10px] font-semibold text-primary/90">
                    {t('calendarToolbar.moreCount', {
                      count: dayEvents.length - 2
                    })}
                  </span>
                ) : null}
              </div>
            </div>
          );

          return dayEvents.length > 0 && isHovered ? (
            <Tooltip
              key={cellDate.toISOString()}
              placement="top"
              content={renderTooltipContent()}
              className="z-[9999] bg-card border border-border shadow-xl rounded-xl p-3 text-left w-60 max-w-sm"
            >
              {cellContent}
            </Tooltip>
          ) : (
            cellContent
          );
        })}
      </div>
    </div>
  );
}
