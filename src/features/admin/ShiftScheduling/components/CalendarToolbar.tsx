import { useMemo } from 'react';

import Button from '@lib/Common/Button';
import Select, { type OptionTypeGlobal } from '@lib/Common/Select';
import clsx from 'clsx';
import { format, setMonth, setYear } from 'date-fns';
import { useTranslation } from 'react-i18next';

import { buildYearOptions, MONTH_OPTIONS } from '../utils/dateHelpers';
import { shiftSchedulingTokens } from '../utils/shiftSchedulingTokens';

import type { CalendarViewMode } from '@api/types/shiftSchedule.dto';

type Props = {
  cursorDate: Date;
  viewMode: CalendarViewMode;
  contextLabel?: string;
  onViewModeChange: (mode: CalendarViewMode) => void;
  onCursorDateChange: (date: Date) => void;
  onToday: () => void;
  onPrev: () => void;
  onNext: () => void;
};

const VIEW_MODES: CalendarViewMode[] = ['month', 'week', 'list'];

export default function CalendarToolbar({
  cursorDate,
  viewMode,
  contextLabel,
  onViewModeChange,
  onCursorDateChange,
  onToday,
  onPrev,
  onNext
}: Props) {
  const { t } = useTranslation('shiftScheduling');
  const yearOptions = useMemo(() => buildYearOptions(), []);
  const monthOptions = useMemo(
    () =>
      MONTH_OPTIONS.map((option) => ({
        ...option,
        label: t(`calendarToolbar.months.${option.value}`)
      })),
    [t]
  );

  const monthValue =
    monthOptions.find((m) => m.value === String(cursorDate.getMonth())) ?? null;

  const yearValue =
    yearOptions.find((y) => y.value === String(cursorDate.getFullYear())) ??
    null;

  const handleMonthChange = (option: OptionTypeGlobal | null) => {
    if (!option?.value) return;
    onCursorDateChange(setMonth(cursorDate, Number(option.value)));
  };

  const handleYearChange = (option: OptionTypeGlobal | null) => {
    if (!option?.value) return;
    onCursorDateChange(setYear(cursorDate, Number(option.value)));
  };

  return (
    <div
      className={clsx(
        'flex shrink-0 flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-card px-4 py-3 shadow-sm',
        shiftSchedulingTokens.toolbarSurface
      )}
    >
      <div className={shiftSchedulingTokens.calendarToolbarRow}>
        <Button
          type="button"
          variant="none"
          title="‹"
          onClick={onPrev}
          aria-label={t('calendarToolbar.previous')}
          className={shiftSchedulingTokens.calendarNavButton}
          titleClassName={shiftSchedulingTokens.calendarNavIcon}
        />
        <Button
          type="button"
          variant="outline"
          title={t('calendarToolbar.today')}
          onClick={onToday}
          className={shiftSchedulingTokens.calendarTodayButton}
        />
        <Button
          type="button"
          variant="none"
          title="›"
          onClick={onNext}
          aria-label={t('calendarToolbar.next')}
          className={shiftSchedulingTokens.calendarNavButton}
          titleClassName={shiftSchedulingTokens.calendarNavIcon}
        />

        <div className="ml-1 flex flex-wrap items-center gap-2">
          <div
            className={clsx(
              shiftSchedulingTokens.calendarSelectMonth,
              shiftSchedulingTokens.calendarSelectWrap
            )}
          >
            <Select
              options={monthOptions}
              value={monthValue}
              onChange={(val) =>
                handleMonthChange(val as OptionTypeGlobal | null)
              }
              placeholder={t('calendarToolbar.month')}
              parentClassName="!gap-0 flex h-full w-full items-center"
              portalRootId={true}
            />
          </div>
          <div
            className={clsx(
              shiftSchedulingTokens.calendarSelectYear,
              shiftSchedulingTokens.calendarSelectWrap
            )}
          >
            <Select
              options={yearOptions}
              value={yearValue}
              onChange={(val) =>
                handleYearChange(val as OptionTypeGlobal | null)
              }
              placeholder={t('calendarToolbar.year')}
              parentClassName="!gap-0 flex h-full w-full items-center"
              portalRootId={true}
            />
          </div>
        </div>

        {contextLabel ? (
          <div className="ml-1 hidden min-w-0 flex-col justify-center sm:flex">
            <span className="truncate text-sm font-medium text-foreground">
              {contextLabel}
            </span>
            <span className="text-xs text-muted-foreground">
              {format(cursorDate, 'MMMM yyyy')}
            </span>
          </div>
        ) : null}
      </div>

      <div className="flex items-center gap-2">
        <div className={shiftSchedulingTokens.viewToggleGroup}>
          {VIEW_MODES.map((mode) => (
            <button
              key={mode}
              type="button"
              onClick={() => onViewModeChange(mode)}
              className={clsx(
                shiftSchedulingTokens.viewToggleButton,
                viewMode === mode
                  ? shiftSchedulingTokens.viewPillActive
                  : shiftSchedulingTokens.viewPillIdle
              )}
            >
              {t(`calendarToolbar.views.${mode}`)}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
