import type { MouseEvent } from 'react';

import clsx from 'clsx';
import { useTranslation } from 'react-i18next';

import { formatTime12Hour } from '@/helper/dateUtils';

import { endsOnNextDay, formatOccurrenceDate } from '../utils/dateHelpers';
import { shiftSchedulingTokens } from '../utils/shiftSchedulingTokens';

import type { SchedulingScopeMode } from '../types';
import type { CalendarEventDTO } from '@api/types/shiftSchedule.dto';

type Props = {
  event: CalendarEventDTO;
  displayMode: SchedulingScopeMode;
  compact?: boolean;
  showDate?: boolean;
  onClick?: (event: MouseEvent<HTMLButtonElement>) => void;
};

function formatTimeRange(
  start?: string,
  end?: string,
  nextDayLabel?: string
): string {
  if (!start || !end) return '';
  const range = `${formatTime12Hour(start)} - ${formatTime12Hour(end)}`;
  return nextDayLabel && endsOnNextDay(start, end)
    ? `${range} ${nextDayLabel}`
    : range;
}

export default function ShiftEventCard({
  event,
  displayMode,
  compact = false,
  showDate = false,
  onClick
}: Props) {
  const { t } = useTranslation('shiftScheduling');
  const timeLabel = formatTimeRange(
    event.start,
    event.end,
    t('common.nextDaySuffix')
  );
  const primarySlot =
    event.slots.find((s) => s.slotOrder === 1) ?? event.slots[0];
  const secondarySlot = event.slots.find((s) => s.slotOrder === 2);

  const primaryLabel =
    displayMode === 'dsp'
      ? event.clientName
      : (primarySlot?.dspName ?? (timeLabel || 'Scheduled'));

  const secondaryLabel =
    displayMode === 'dsp'
      ? showDate
        ? null
        : timeLabel
      : event.isTwoToOne && secondarySlot
        ? `2: ${secondarySlot.dspName}`
        : !compact && timeLabel
          ? showDate
            ? null
            : timeLabel
          : primarySlot?.dspName && !event.isTwoToOne
            ? showDate
              ? null
              : timeLabel
            : null;

  return (
    <button
      type="button"
      onClick={(e) => onClick?.(e)}
      className={clsx(
        compact
          ? shiftSchedulingTokens.eventCard
          : 'group relative flex w-full shrink-0 cursor-pointer flex-col rounded-xl border border-border bg-card px-4 py-3 text-left shadow-sm transition-all duration-200 hover:border-primary/40 hover:bg-muted/30 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/50'
      )}
    >
      <div className="flex w-full items-center justify-between gap-4">
        <div className="flex items-start gap-2.5 min-w-0 flex-1">
          <span
            className={clsx(
              shiftSchedulingTokens.eventDot,
              compact ? 'mt-0.5' : 'mt-1.5'
            )}
            aria-hidden
          />
          <div className="min-w-0 flex-1">
            {showDate && event.occurrenceDate ? (
              <p
                className={clsx(
                  compact
                    ? 'text-[10px] leading-tight text-muted-foreground'
                    : 'text-xs font-semibold leading-tight text-primary'
                )}
              >
                {formatOccurrenceDate(event.occurrenceDate)}
                {timeLabel ? ` · ${timeLabel}` : ''}
              </p>
            ) : !compact && displayMode === 'client' && timeLabel ? (
              <p className="text-xs leading-tight text-muted-foreground">
                {timeLabel}
              </p>
            ) : null}
            <p
              className={clsx(
                'truncate font-medium text-foreground',
                compact
                  ? 'text-[10px] leading-none'
                  : 'text-sm font-semibold mt-0.5'
              )}
            >
              {primaryLabel}
            </p>
            {secondaryLabel && !compact ? (
              <p className="mt-1 truncate text-xs text-muted-foreground">
                {displayMode === 'client' && event.isTwoToOne && primarySlot
                  ? `1: ${primarySlot.dspName}${secondarySlot ? ` · ${secondaryLabel}` : ''}`
                  : secondaryLabel}
              </p>
            ) : null}
          </div>
        </div>
        {!compact && (
          <span className="text-muted-foreground/60 transition-transform duration-200 group-hover:translate-x-0.5 text-lg font-medium select-none pr-1">
            &rsaquo;
          </span>
        )}
      </div>
    </button>
  );
}
