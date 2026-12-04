import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent
} from 'react';

import { shiftSchedulingTokens as tokens } from '@features/admin/ShiftScheduling/utils/shiftSchedulingTokens';
import clsx from 'clsx';
import {
  addDays,
  endOfMonth,
  format,
  isSameDay,
  isSameMonth,
  isToday,
  startOfDay,
  startOfMonth,
  startOfWeek
} from 'date-fns';
import { useTranslation } from 'react-i18next';

import type {
  CalendarEventItemDTO,
  CalendarViewMode
} from '@api/types/events.dto';

const WEEKDAY_KEYS = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'] as const;
const HOUR_HEIGHT = 64;
const HOURS = Array.from({ length: 24 }, (_, hour) => hour);

type Props = {
  cursorDate: Date;
  viewMode: CalendarViewMode;
  events: CalendarEventItemDTO[];
  selectedDate: Date | null;
  onSelectDate: (date: Date) => void;
  onSelectEvent: (event: CalendarEventItemDTO) => void;
};

/** Last day the event visibly occupies; an end at exactly midnight belongs to the previous day. */
function lastVisibleDay(event: CalendarEventItemDTO): Date {
  const end = new Date(event.endsAt);
  const start = new Date(event.startsAt);
  if (
    end.getTime() > start.getTime() &&
    end.getHours() === 0 &&
    end.getMinutes() === 0
  ) {
    return addDays(end, -1);
  }
  return end;
}

function eventsForDate(
  events: CalendarEventItemDTO[],
  date: Date
): CalendarEventItemDTO[] {
  const key = format(date, 'yyyy-MM-dd');
  return events.filter((event) => {
    const startKey = format(new Date(event.startsAt), 'yyyy-MM-dd');
    const endKey = format(lastVisibleDay(event), 'yyyy-MM-dd');
    return key >= startKey && key <= endKey;
  });
}

type MonthEventSegment = {
  event: CalendarEventItemDTO;
  startColumn: number;
  endColumn: number;
  lane: number;
};

function isMultiDayEvent(event: CalendarEventItemDTO): boolean {
  return (
    format(new Date(event.startsAt), 'yyyy-MM-dd') !==
    format(lastVisibleDay(event), 'yyyy-MM-dd')
  );
}

function monthEventSegments(
  events: CalendarEventItemDTO[],
  weekDays: Date[]
): MonthEventSegment[] {
  const dayKeys = weekDays.map((day) => format(day, 'yyyy-MM-dd'));
  const weekStart = dayKeys[0];
  const weekEnd = dayKeys[dayKeys.length - 1];
  const laneEnds: number[] = [];

  return events
    .map((event) => {
      const eventStart = format(new Date(event.startsAt), 'yyyy-MM-dd');
      const eventEnd = format(lastVisibleDay(event), 'yyyy-MM-dd');
      return {
        event,
        startColumn: dayKeys.findIndex((key) => key >= eventStart),
        endColumn:
          dayKeys.length -
          1 -
          [...dayKeys].reverse().findIndex((key) => key <= eventEnd),
        eventStart,
        eventEnd
      };
    })
    .filter(
      ({ eventStart, eventEnd, startColumn, endColumn }) =>
        eventStart <= weekEnd &&
        eventEnd >= weekStart &&
        startColumn >= 0 &&
        endColumn >= 0
    )
    .sort((a, b) => a.startColumn - b.startColumn || b.endColumn - a.endColumn)
    .map(({ event, startColumn, endColumn }) => {
      let lane = laneEnds.findIndex((lastColumn) => lastColumn < startColumn);
      if (lane === -1) lane = laneEnds.length;
      laneEnds[lane] = endColumn;
      return { event, startColumn, endColumn, lane };
    });
}

function formatTimeLabel(
  event: CalendarEventItemDTO,
  allDayLabel: string
): string {
  if (event.isAllDay) return allDayLabel;
  try {
    return `${format(new Date(event.startsAt), 'h:mm a')} – ${format(new Date(event.endsAt), 'h:mm a')}`;
  } catch {
    return '';
  }
}

function formatMonthStartTime(event: CalendarEventItemDTO): string | null {
  if (event.isAllDay) return null;
  try {
    return format(new Date(event.startsAt), 'h:mm a');
  } catch {
    return null;
  }
}

function MonthEventChipLabel({
  event,
  showStartTime = true,
  tone = 'default'
}: {
  event: CalendarEventItemDTO;
  showStartTime?: boolean;
  tone?: 'default' | 'onPrimary';
}) {
  const startTime = showStartTime ? formatMonthStartTime(event) : null;
  const timeClass =
    tone === 'onPrimary'
      ? 'text-primary-foreground/90'
      : 'text-muted-foreground';
  const titleClass =
    tone === 'onPrimary' ? 'text-primary-foreground' : 'text-foreground';

  return (
    <span className="flex min-w-0 items-center gap-1 overflow-hidden">
      {startTime ? (
        <span
          className={clsx(
            'shrink-0 text-[10px] font-semibold tabular-nums sm:text-[11px]',
            timeClass
          )}
        >
          {startTime}
        </span>
      ) : null}
      <span
        className={clsx(
          'min-w-0 truncate text-[11px] font-medium sm:text-xs',
          titleClass
        )}
      >
        {event.title}
      </span>
    </span>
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

/** Clips an event to the given day so multi-day events render a block on each day they span. */
function eventPosition(event: CalendarEventItemDTO, date: Date) {
  const dayStart = startOfDay(date).getTime();
  const dayEnd = addDays(startOfDay(date), 1).getTime();
  const segmentStart = Math.max(new Date(event.startsAt).getTime(), dayStart);
  const segmentEnd = Math.min(new Date(event.endsAt).getTime(), dayEnd);

  const startMinutes = (segmentStart - dayStart) / 60_000;
  const durationMinutes = Math.max((segmentEnd - segmentStart) / 60_000, 30);
  const visibleDurationMinutes = Math.min(
    durationMinutes,
    24 * 60 - startMinutes
  );

  return {
    top: (startMinutes / 60) * HOUR_HEIGHT,
    height: Math.max((visibleDurationMinutes / 60) * HOUR_HEIGHT, 30),
    continuesBefore: new Date(event.startsAt).getTime() < dayStart,
    continuesAfter: new Date(event.endsAt).getTime() > dayEnd
  };
}

export default function EventsCalendar({
  cursorDate,
  viewMode,
  events,
  selectedDate,
  onSelectDate,
  onSelectEvent
}: Props) {
  const { t } = useTranslation('events');
  const [hoveredDate, setHoveredDate] = useState<string | null>(null);
  const weekScrollRef = useRef<HTMLDivElement>(null);

  const days = useMemo(() => {
    if (viewMode === 'list') return [];
    if (viewMode === 'week') {
      const start = startOfWeek(cursorDate);
      return Array.from({ length: 7 }, (_, index) => addDays(start, index));
    }

    const start = startOfWeek(startOfMonth(cursorDate));
    const end = endOfMonth(cursorDate);
    const list: Date[] = [];
    let day = start;
    while (day <= end || list.length % 7 !== 0) {
      list.push(day);
      day = addDays(day, 1);
    }
    return list;
  }, [cursorDate, viewMode]);

  useEffect(() => {
    if (viewMode === 'week' && weekScrollRef.current) {
      weekScrollRef.current.scrollTop = 7 * HOUR_HEIGHT;
    }
  }, [cursorDate, viewMode]);

  if (viewMode === 'list') {
    const sorted = [...events].sort((a, b) =>
      a.startsAt.localeCompare(b.startsAt)
    );
    return (
      <div className={tokens.listSurface}>
        <div className={tokens.listScroll}>
          <div className="flex flex-col gap-3.5">
            {sorted.length === 0 ? (
              <p className="py-8 text-center text-sm text-muted-foreground">
                {t('noEvents')}
              </p>
            ) : (
              sorted.map((event) => (
                <button
                  key={event.id}
                  type="button"
                  className={clsx(tokens.eventCard, 'p-3 text-left')}
                  onClick={() => {
                    onSelectDate(new Date(`${event.occurrenceDate}T12:00:00`));
                    onSelectEvent(event);
                  }}
                >
                  <div className="text-xs text-muted-foreground">
                    {event.occurrenceDate} ·{' '}
                    {formatTimeLabel(event, t('allDay'))}
                  </div>
                  <div className="font-medium text-foreground">
                    {event.title}
                  </div>
                  {event.location ? (
                    <div className="text-xs text-muted-foreground">
                      {event.location}
                    </div>
                  ) : null}
                </button>
              ))
            )}
          </div>
        </div>
      </div>
    );
  }

  if (viewMode === 'week') {
    const allDayEvents = events.filter((event) => event.isAllDay);
    const timedEvents = events.filter((event) => !event.isAllDay);
    const allDaySegments = monthEventSegments(allDayEvents, days);
    const allDayLaneCount =
      allDaySegments.length > 0
        ? Math.max(...allDaySegments.map((segment) => segment.lane)) + 1
        : 0;

    return (
      <div className="flex h-full min-h-0 flex-col overflow-hidden rounded-xl border border-border bg-card shadow-sm">
        <div className="grid shrink-0 grid-cols-[64px_repeat(7,minmax(0,1fr))] border-b border-border bg-card">
          <div className="border-r border-border" />
          {days.map((date) => (
            <button
              key={date.toISOString()}
              type="button"
              onClick={() => onSelectDate(date)}
              className="border-r border-border px-2 py-2 text-center last:border-r-0 hover:bg-muted/40"
            >
              <span className="block text-[11px] font-medium uppercase text-muted-foreground">
                {t(`weekdays.${WEEKDAY_KEYS[date.getDay()]}`)}
              </span>
              <span
                className={clsx(
                  'mx-auto mt-1 flex size-8 items-center justify-center rounded-full text-sm font-semibold text-foreground',
                  isToday(date) && 'bg-primary text-primary-foreground'
                )}
              >
                {format(date, 'd')}
              </span>
            </button>
          ))}
        </div>

        <div className="relative shrink-0 border-b border-border bg-muted/15">
          <div className="grid grid-cols-[64px_repeat(7,minmax(0,1fr))]">
            <div className="border-r border-border px-2 py-2 text-right text-[10px] text-muted-foreground">
              {t('allDay')}
            </div>
            {days.map((date) => (
              <div
                key={date.toISOString()}
                className="border-r border-border last:border-r-0"
                style={{
                  minHeight: `${Math.max(40, allDayLaneCount * 24 + 8)}px`
                }}
              />
            ))}
          </div>
          <div className="pointer-events-none absolute inset-y-0 left-16 right-0 top-1 grid grid-cols-7">
            {allDaySegments.map(({ event, startColumn, endColumn, lane }) => (
              <button
                key={event.id}
                type="button"
                className="pointer-events-auto mx-1 h-5 truncate rounded bg-primary px-2 text-left text-[11px] font-medium leading-5 text-primary-foreground shadow-sm hover:brightness-95"
                style={{
                  gridColumn: `${startColumn + 1} / ${endColumn + 2}`,
                  marginTop: `${lane * 24}px`
                }}
                title={event.title}
                onClick={() => onSelectEvent(event)}
              >
                {event.title}
              </button>
            ))}
          </div>
        </div>

        <div ref={weekScrollRef} className="min-h-0 flex-1 overflow-y-auto">
          <div
            className="grid grid-cols-[64px_repeat(7,minmax(0,1fr))]"
            style={{ height: `${24 * HOUR_HEIGHT}px` }}
          >
            <div className="relative border-r border-border">
              {HOURS.map((hour) => (
                <div
                  key={hour}
                  className="absolute right-2 -translate-y-1/2 text-[10px] text-muted-foreground"
                  style={{ top: `${hour * HOUR_HEIGHT}px` }}
                >
                  {hour === 0 ? '' : format(new Date(2026, 0, 1, hour), 'h a')}
                </div>
              ))}
            </div>

            {days.map((date) => {
              const dayEvents = eventsForDate(timedEvents, date);
              return (
                <div
                  key={date.toISOString()}
                  className="relative border-r border-border last:border-r-0"
                  onClick={(clickEvent) => {
                    if (clickEvent.target !== clickEvent.currentTarget) return;
                    const rect =
                      clickEvent.currentTarget.getBoundingClientRect();
                    const rawMinutes =
                      ((clickEvent.clientY - rect.top) / HOUR_HEIGHT) * 60;
                    const roundedMinutes = Math.round(rawMinutes / 15) * 15;
                    const selected = new Date(date);
                    selected.setHours(
                      Math.floor(roundedMinutes / 60),
                      roundedMinutes % 60,
                      0,
                      0
                    );
                    onSelectDate(selected);
                  }}
                >
                  {HOURS.map((hour) => (
                    <div
                      key={hour}
                      className="pointer-events-none absolute inset-x-0 border-t border-border/70"
                      style={{ top: `${hour * HOUR_HEIGHT}px` }}
                    />
                  ))}
                  <div className="pointer-events-none absolute inset-y-0 left-1/2 border-l border-dashed border-border/40" />

                  {dayEvents.map((event) => {
                    const position = eventPosition(event, date);
                    return (
                      <button
                        key={event.id}
                        type="button"
                        onClick={() => onSelectEvent(event)}
                        className={clsx(
                          'absolute left-1 right-1 z-[1] overflow-hidden border border-primary/30 bg-primary/15 px-2 py-1 text-left text-primary shadow-sm hover:bg-primary/20',
                          position.continuesBefore
                            ? 'rounded-t-none border-t-0'
                            : 'rounded-t-md',
                          position.continuesAfter
                            ? 'rounded-b-none border-b-0'
                            : 'rounded-b-md'
                        )}
                        style={{
                          top: `${position.top}px`,
                          height: `${position.height}px`
                        }}
                        title={`${event.title} · ${formatTimeLabel(event, t('allDay'))}`}
                      >
                        <span className="block truncate text-xs font-semibold">
                          {event.title}
                        </span>
                        <span className="block truncate text-[10px]">
                          {formatTimeLabel(event, t('allDay'))}
                        </span>
                        {event.location && position.height >= 52 ? (
                          <span className="block truncate text-[10px] opacity-80">
                            {event.location}
                          </span>
                        ) : null}
                      </button>
                    );
                  })}
                </div>
              );
            })}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className={tokens.calendarSurface}>
      <div className={tokens.calendarHeader}>
        {WEEKDAY_KEYS.map((d) => (
          <div key={d} className="py-2">
            {t(`weekdays.${d}`)}
          </div>
        ))}
      </div>
      <div className="flex min-h-0 flex-1 flex-col">
        {Array.from({ length: Math.ceil(days.length / 7) }, (_, weekIndex) => {
          const weekDays = days.slice(weekIndex * 7, weekIndex * 7 + 7);
          const segments = monthEventSegments(
            events.filter(isMultiDayEvent),
            weekDays
          );
          const laneCount =
            segments.length > 0
              ? Math.max(...segments.map((segment) => segment.lane)) + 1
              : 0;

          return (
            <div
              key={format(weekDays[0], 'yyyy-MM-dd')}
              className="relative grid min-h-0 flex-1 grid-cols-7"
            >
              {weekDays.map((date) => {
                const key = format(date, 'yyyy-MM-dd');
                const dayEvents = eventsForDate(
                  events.filter((event) => !isMultiDayEvent(event)),
                  date
                );
                const muted = !isSameMonth(date, cursorDate);
                const selected = selectedDate
                  ? isSameDay(date, selectedDate)
                  : false;
                const today = isToday(date);
                const visible = dayEvents.slice(0, 2);
                const more = dayEvents.length - visible.length;

                return (
                  <div
                    key={key}
                    role="button"
                    tabIndex={0}
                    className={clsx(
                      tokens.calendarCell,
                      muted && tokens.calendarCellMuted,
                      selected && tokens.calendarCellSelected,
                      today && tokens.calendarCellToday
                    )}
                    onClick={() => onSelectDate(date)}
                    onKeyDown={(e) =>
                      handleCellKeyDown(e, () => onSelectDate(date))
                    }
                    onMouseEnter={() => setHoveredDate(key)}
                    onMouseLeave={() => setHoveredDate(null)}
                  >
                    <div className="flex items-center justify-between">
                      <span
                        className={clsx(
                          'text-sm font-medium',
                          today && tokens.todayCircle
                        )}
                      >
                        {format(date, 'd')}
                      </span>
                    </div>
                    <div
                      className={tokens.calendarEvents}
                      style={{ paddingTop: `${laneCount * 24}px` }}
                    >
                      {visible.map((event) => (
                        <button
                          key={event.id}
                          type="button"
                          className={tokens.eventCard}
                          title={`${event.title} (${formatTimeLabel(event, t('allDay'))})`}
                          onClick={(e) => {
                            e.stopPropagation();
                            onSelectEvent(event);
                          }}
                        >
                          <MonthEventChipLabel event={event} />
                        </button>
                      ))}
                      {more > 0 ? (
                        <span className="text-[10px] text-muted-foreground">
                          {t('moreCount', { count: more })}
                        </span>
                      ) : null}
                    </div>
                    {hoveredDate === key && dayEvents.length > 2 ? (
                      <div className="pointer-events-none absolute left-1 right-1 top-8 z-10 rounded border border-border bg-card p-2 text-xs shadow-md">
                        {dayEvents.map((event) => (
                          <div
                            key={event.id}
                            className="min-w-0 overflow-hidden"
                          >
                            <MonthEventChipLabel event={event} />
                          </div>
                        ))}
                      </div>
                    ) : null}
                  </div>
                );
              })}

              <div className="pointer-events-none absolute inset-x-0 top-9 z-[2] grid grid-cols-7">
                {segments.map(({ event, startColumn, endColumn, lane }) => {
                  const startsThisWeek =
                    format(weekDays[startColumn], 'yyyy-MM-dd') ===
                    format(new Date(event.startsAt), 'yyyy-MM-dd');
                  const startTime =
                    !event.isAllDay && startsThisWeek
                      ? formatMonthStartTime(event)
                      : null;

                  return (
                    <button
                      key={`${event.id}-${weekIndex}`}
                      type="button"
                      className="pointer-events-auto mx-1 flex h-5 min-w-0 items-center overflow-hidden rounded bg-primary px-2 text-left text-[11px] font-medium leading-5 text-primary-foreground shadow-sm hover:brightness-95"
                      style={{
                        gridColumn: `${startColumn + 1} / ${endColumn + 2}`,
                        gridRow: 1,
                        marginTop: `${lane * 24}px`
                      }}
                      title={`${event.title} (${formatTimeLabel(event, t('allDay'))})`}
                      onClick={(clickEvent) => {
                        clickEvent.stopPropagation();
                        onSelectEvent(event);
                      }}
                    >
                      <MonthEventChipLabel
                        event={event}
                        showStartTime={Boolean(startTime)}
                        tone="onPrimary"
                      />
                    </button>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
