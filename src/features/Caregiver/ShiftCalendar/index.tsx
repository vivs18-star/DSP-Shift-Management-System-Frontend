import { useEffect, useMemo, useRef, useState } from 'react';

import { useLocalVisits } from '@api/newShift';
import {
  fetchPatientProfileImageBlob,
  useGetPatientListOffline
} from '@api/patient';
import DspBadge from '@features/Caregiver/Dashboard/components/DspBadge';
import { resolveClientSummaryFromVisit } from '@features/Caregiver/MyShift/myShiftHubUtils';
import { useDspShiftModal } from '@features/Caregiver/shared/DspShiftModalProvider';
import { useOfflineSync } from '@hooks/useOfflineFormSync';
import Icon from '@lib/Common/Icon';
import { ShiftCalendarSkeleton } from '@lib/Common/Skeleton';
import clsx from 'clsx';
import moment from 'moment';
import { useTranslation } from 'react-i18next';

import { formatDate, formatDateISO, getMomentLocale } from '@/helper/dateUtils';
import { getServiceTypeLabel } from '@/i18n/serviceTypeLabels';

import {
  addCalendarMonths,
  buildClientSummaryMap,
  CalendarViewMode,
  exportMonthShiftsCsv,
  filterVisitsBySearch,
  formatDurationHours,
  formatShiftTimeRange,
  getShiftStatusLabel,
  getShiftStatusVariant,
  getVisitClientName,
  getVisitDurationHours,
  getVisitScheduleTimestamp,
  getVisitsForSelectedDay,
  getWeekdayLabels,
  groupVisitsByDay,
  isSameCalendarDay,
  monthGridDates,
  visitsForMonth,
  weekDatesFor
} from './shiftCalendarUtils';
import { isPastCalendarDay } from './calendarDayUtils';
import CalendarShiftChip from './CalendarShiftChip';
import DayShiftList from './DayShiftList';
import MonthGrid from './MonthGrid';

import type {
  MyShiftClientSummary,
  MyShiftVisit
} from '@features/Caregiver/MyShift/myShiftHubTypes';

// const toolbarIconBtnClass =
//   'flex h-9 w-9 shrink-0 items-center justify-center rounded-md border border-border bg-card text-foreground hover:bg-muted/30';

function formatFullSelectedDate(date: Date): string {
  return moment(date).locale(getMomentLocale()).format('dddd, MMM D, YYYY');
}

function DetailFieldRow({
  icon,
  label,
  value
}: {
  icon: React.ComponentProps<typeof Icon>['name'];
  label: string;
  value: string;
}) {
  return (
    <div className="flex items-center gap-[10px] pb-[15px] mb-[15px] border-b border-b-mediumDarkBorder last:mb-0 last:pb-0 last:border-b-0 dark:border-b-base200">
      <Icon
        name={icon}
        strokeWidth="1"
        className="size-[24px] stroke-primary shrink-0 dark:stroke-[#ffffff]"
      />
      <div className="w-full">
        <p className="text-[14px] font-semibold text-grey500">{label}</p>
        <p className="text-[12px] text-grey400">{value}</p>
      </div>
    </div>
  );
}

function SummaryRow({
  icon,
  label,
  value
}: {
  icon: React.ComponentProps<typeof Icon>['name'];
  label: string;
  value: string;
}) {
  return (
    <div className="flex items-center gap-1.5 pb-[16px] mb-[16px] border-b-[1px] border-b-mediumDarkBorder last:pb-0 last:mb-0 last:border-b-0 dark:border-b-base200">
      <Icon
        name={icon}
        strokeWidth="2"
        className="size-[18px] stroke-grey500 shrink-0 relative top-[-1px]"
      />
      <span className="inline-block min-w-0 flex-1 text-[12px] text-grey500 font-semibold">
        {label}
      </span>
      <span className="inline-block text-[12px] text-grey500 font-semibold">
        {value}
      </span>
    </div>
  );
}

function MonthYearDropdown({
  value,
  onChange
}: {
  value: Date;
  onChange: (date: Date) => void;
}) {
  const { t } = useTranslation('dsp');
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const momentLocale = getMomentLocale();
  const months = moment.localeData(momentLocale).months();
  const year = value.getFullYear();
  const month = value.getMonth();

  useEffect(() => {
    if (!open) return;

    const handlePointerDown = (event: MouseEvent) => {
      if (!containerRef.current?.contains(event.target as Node)) {
        setOpen(false);
      }
    };

    document.addEventListener('mousedown', handlePointerDown);
    return () => document.removeEventListener('mousedown', handlePointerDown);
  }, [open]);

  const selectMonth = (nextMonth: number) => {
    const lastDay = new Date(year, nextMonth + 1, 0).getDate();
    const day = Math.min(value.getDate(), lastDay);
    onChange(new Date(year, nextMonth, day));
    setOpen(false);
  };

  const shiftYear = (delta: number) => {
    const lastDay = new Date(year + delta, month + 1, 0).getDate();
    const day = Math.min(value.getDate(), lastDay);
    onChange(new Date(year + delta, month, day));
  };

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        aria-expanded={open}
        aria-haspopup="listbox"
        onClick={() => setOpen((current) => !current)}
        className="cursor-pointer py-1 px-4 border border-mediumDarkBorder rounded-[10px] flex items-center justify-center min-w-[90px] text-[14px] text-grey500 hover:bg-grey100 h-[36px] md:h-[44px] dark:border-base200 dark:hover:bg-base200"
      >
        <span className="inline-block">
          {moment(value).locale(momentLocale).format('MMMM YYYY')}
        </span>
        <Icon
          name="chevronDown"
          strokeWidth="2"
          className={clsx(
            'size-[20px] stroke-grey500 ml-1 relative top-[-1px]',
            open && 'rotate-180'
          )}
        />
      </button>

      {open ? (
        <div
          role="listbox"
          className="absolute top-[calc(100%+6px)] z-30 w-[248px] rounded-[12px] border border-mediumDarkBorder bg-white p-4 shadow-xl right-0 md:left-0 md:right-unset dark:bg-base400 dark:border-base200"
        >
          <div className="mb-3 flex items-center justify-between">
            <button
              type="button"
              aria-label={t('calendar.aria.previousYear')}
              onClick={() => shiftYear(-1)}
              className="size-[38px] border border-mediumDarkBorder rounded-[10px] flex items-center justify-center cursor-pointer hover:bg-grey100 dark:border-base200 dark:hover:bg-base200"
            >
              <Icon
                name="chevronDown"
                className="size-full p-1.5 stroke-grey500 rotate-90"
              />
            </button>
            <span className="text-[14px] font-semibold text-grey500">
              {year}
            </span>
            <button
              type="button"
              aria-label={t('calendar.aria.nextYear')}
              onClick={() => shiftYear(1)}
              className="size-[38px] border border-mediumDarkBorder rounded-[10px] flex items-center justify-center cursor-pointer hover:bg-grey100 dark:border-base200 dark:hover:bg-base200"
            >
              <Icon
                name="chevronDown"
                className="size-full p-1.5 stroke-grey500 -rotate-90"
              />
            </button>
          </div>

          <div className="grid grid-cols-3 gap-1.5">
            {months.map((label, index) => {
              const isActive = index === month;
              return (
                <button
                  key={label}
                  type="button"
                  role="option"
                  aria-selected={isActive}
                  onClick={() => selectMonth(index)}
                  className={clsx(
                    'rounded-[6px] px-2 py-2 text-[12px] font-medium cursor-pointer',
                    isActive
                      ? 'bg-dsp-cta text-on-brand'
                      : 'text-grey500 hover:bg-grey100 dark:hover:bg-base500'
                  )}
                >
                  {label.slice(0, 3)}
                </button>
              );
            })}
          </div>
        </div>
      ) : null}
    </div>
  );
}

function getClientInitials(client: MyShiftClientSummary): string {
  const first = client.firstName?.trim().charAt(0) ?? '';
  const last = client.lastName?.trim().charAt(0) ?? '';
  return `${first}${last}`.toUpperCase() || 'C';
}

function ClientAvatar({
  client,
  size = 'md',
  className
}: {
  client: MyShiftClientSummary;
  size?: 'sm' | 'md' | 'lg';
  className: string;
}) {
  const { t } = useTranslation('dsp');
  const [imageUrl, setImageUrl] = useState<string | null>(null);

  useEffect(() => {
    if (!client.profileImageFileId || !navigator.onLine) {
      setImageUrl(null);
      return;
    }

    let cancelled = false;
    let objectUrl: string | null = null;

    void fetchPatientProfileImageBlob(client.clientId)
      .then(({ blob }) => {
        if (cancelled) return;
        objectUrl = URL.createObjectURL(blob);
        setImageUrl(objectUrl);
      })
      .catch(() => {
        if (!cancelled) setImageUrl(null);
      });

    return () => {
      cancelled = true;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [client.clientId, client.profileImageFileId]);

  return (
    <div
      className={clsx(
        'flex shrink-0 items-center justify-center overflow-hidden rounded-full bg-dsp-brand font-semibold text-white',
        size === 'sm' && 'h-10 w-10 text-sm',
        size === 'md' && 'h-12 w-12 text-base',
        size === 'lg' && 'h-14 w-14 text-lg',
        className
      )}
    >
      {imageUrl ? (
        <img
          src={imageUrl}
          alt={t('calendar.clientProfileAlt')}
          className="h-full w-full object-cover"
        />
      ) : (
        getClientInitials(client)
      )}
    </div>
  );
}

function CalendarCard({
  children,
  className
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return <section className={clsx('', className)}>{children}</section>;
}

function WeekGrid({
  dates,
  selectedDate,
  selectedVisitId,
  visitsByDay,
  onSelectDate,
  onSelectVisit
}: {
  dates: Date[];
  selectedDate: Date;
  selectedVisitId: string | null;
  visitsByDay: Record<string, MyShiftVisit[]>;
  onSelectDate: (date: Date) => void;
  onSelectVisit: (visit: MyShiftVisit) => void;
}) {
  const today = new Date();

  return (
    <div className="grid grid-cols-1 gap-3 md:grid-cols-7">
      {dates.map((date) => {
        const key = date.toISOString();
        const dayVisits = visitsByDay[key] ?? [];
        const isSelected = isSameCalendarDay(date, selectedDate);
        const isToday = isSameCalendarDay(date, today);
        const isPast = isPastCalendarDay(date, today);

        return (
          <div
            key={key}
            className={clsx(
              'weekBox min-h-[220px] rounded-lg border border-mediumDarkBorder py-2 px-3 dark:border-base200',
              isSelected &&
                'active border-mediumDarkBorder bg-grey100 dark:border-base200 dark:bg-base500',
              isPast && !isSelected && 'opacity-80'
            )}
          >
            <button
              type="button"
              onClick={() => onSelectDate(date)}
              className="mb-1.5 flex w-full items-center justify-between"
            >
              <span
                className={clsx(
                  'text-[12px] font-medium',
                  isPast ? 'text-grey400' : 'text-grey500'
                )}
              >
                {getWeekdayLabels()[date.getDay()]}
              </span>
              <span
                className={clsx(
                  'flex size-[24px] items-center justify-center rounded-full text-[12px] font-medium',
                  isSelected
                    ? 'bg-dsp-cta text-on-brand'
                    : isToday
                      ? 'text-dsp-link'
                      : isPast
                        ? 'text-grey400'
                        : 'text-grey500'
                )}
              >
                {date.getDate()}
              </span>
            </button>
            <div className="">
              {dayVisits.map((visit) => (
                <CalendarShiftChip
                  key={String(visit.id)}
                  visit={visit}
                  isSelected={String(visit.id) === selectedVisitId}
                  muted={isPast}
                  onSelect={() => {
                    onSelectDate(date);
                    onSelectVisit(visit);
                  }}
                />
              ))}
            </div>
          </div>
        );
      })}
    </div>
  );
}

function ListView({
  visits,
  selectedVisitId,
  onSelectVisit
}: {
  visits: MyShiftVisit[];
  selectedVisitId: string | null;
  onSelectVisit: (visit: MyShiftVisit) => void;
}) {
  const { t } = useTranslation('dsp');

  if (visits.length === 0) {
    return (
      <div className="flex min-h-[240px] items-center justify-center text-sm text-muted-foreground">
        {t('calendar.noShiftsForMonth')}
      </div>
    );
  }

  return (
    <div className="space-y-2">
      {visits.map((visit) => {
        const start = visit.scheduledStartAt || visit.startedAt;
        return (
          <button
            key={String(visit.id)}
            type="button"
            onClick={() => onSelectVisit(visit)}
            className={clsx(
              'flex w-full cursor-pointer items-center justify-between rounded-[10px] px-3 py-3 text-left',
              String(visit.id) === selectedVisitId
                ? 'border border-mediumDarkBorder dark:border-base200'
                : 'border border-mediumDarkBorder dark:border-base200'
            )}
          >
            <div className="min-w-0">
              <p className="truncate font-semibold text-grey500 text-[12px] md:text-[14px]">
                {getVisitClientName(visit)}
              </p>
              <p className="text-grey400 text-[10px] md:text-[12px]">
                {start ? formatDate(start) : t('calendar.dateNotSet')} ·{' '}
                {formatShiftTimeRange(visit)}
              </p>
            </div>
            <DspBadge variant={getShiftStatusVariant(visit)}>
              {getShiftStatusLabel(visit)}
            </DspBadge>
          </button>
        );
      })}
    </div>
  );
}

export default function ShiftCalendar() {
  const { t } = useTranslation('dsp');
  const { t: tCommon } = useTranslation('common');
  const { openShift } = useDspShiftModal();
  const { synced, isOnline, isSyncing } = useOfflineSync();
  const { data: localVisitsResponse, refetch, isLoading } = useLocalVisits();
  const { data: offlineClients = [] } = useGetPatientListOffline();

  const [viewMonth, setViewMonth] = useState(() => new Date());
  const [selectedDate, setSelectedDate] = useState(() => new Date());
  const [selectedVisitId, setSelectedVisitId] = useState<string | null>(null);
  const [viewMode, setViewMode] = useState<CalendarViewMode>('month');
  const [searchQuery, setSearchQuery] = useState('');
  const [searchOpen, setSearchOpen] = useState(false);

  const localVisits = (localVisitsResponse ?? []) as MyShiftVisit[];
  const clientsById = useMemo(
    () => buildClientSummaryMap(offlineClients),
    [offlineClients]
  );

  useEffect(() => {
    if (isOnline && synced) {
      refetch();
    } else if (!isOnline) {
      refetch();
    }
  }, [isOnline, refetch, synced]);

  const filteredVisits = useMemo(
    () => filterVisitsBySearch(localVisits, searchQuery),
    [localVisits, searchQuery]
  );

  const monthVisits = useMemo(
    () => visitsForMonth(filteredVisits, viewMonth),
    [filteredVisits, viewMonth]
  );

  const gridDates = useMemo(() => {
    if (viewMode === 'week') return weekDatesFor(selectedDate);
    return monthGridDates(viewMonth);
  }, [selectedDate, viewMode, viewMonth]);

  const visibleVisits = useMemo(() => {
    if (viewMode !== 'week') return monthVisits;
    const dateKeys = new Set(
      gridDates.map((date) => moment(date).format('YYYY-MM-DD'))
    );
    return filteredVisits.filter((visit) => {
      const scheduleTs = getVisitScheduleTimestamp(visit);
      if (scheduleTs == null) return false;
      return dateKeys.has(formatDateISO(new Date(scheduleTs).toISOString()));
    });
  }, [filteredVisits, gridDates, monthVisits, viewMode]);

  const visitsByDay = useMemo(
    () => groupVisitsByDay(visibleVisits, gridDates),
    [gridDates, visibleVisits]
  );

  const selectedDayVisits = useMemo(
    () => getVisitsForSelectedDay(visitsByDay, gridDates, selectedDate),
    [gridDates, selectedDate, visitsByDay]
  );

  const selectedVisit = useMemo(() => {
    if (selectedVisitId) {
      const match = selectedDayVisits.find(
        (visit) => String(visit.id) === selectedVisitId
      );
      if (match) return match;
    }
    return selectedDayVisits[0] ?? null;
  }, [selectedDayVisits, selectedVisitId]);

  const selectedClient = useMemo<MyShiftClientSummary | null>(() => {
    if (!selectedVisit) return null;
    return (
      resolveClientSummaryFromVisit(selectedVisit, clientsById) ?? {
        clientId: '',
        firstName: getVisitClientName(selectedVisit),
        lastName: '',
        profileImageFileId: null
      }
    );
  }, [clientsById, selectedVisit]);

  const dailySummary = useMemo(() => {
    const totalHours = selectedDayVisits.reduce(
      (sum, visit) => sum + getVisitDurationHours(visit),
      0
    );
    const notesCount = selectedDayVisits.filter((visit) =>
      Boolean(visit.notes?.trim())
    ).length;

    return {
      visitCount: selectedDayVisits.length,
      totalHours: formatDurationHours(totalHours),
      notesCount
    };
  }, [selectedDayVisits]);

  const serviceTypeLabel = selectedVisit?.serviceType
    ? (getServiceTypeLabel(selectedVisit.serviceType, tCommon) ??
      selectedVisit.serviceType)
    : t('calendar.notSet');

  const isContentLoading =
    isLoading || isSyncing || (isOnline && !synced && localVisits.length === 0);

  const handleSelectDate = (date: Date) => {
    setSelectedDate(date);
    setSelectedVisitId(null);
    if (date.getMonth() !== viewMonth.getMonth()) {
      setViewMonth(new Date(date.getFullYear(), date.getMonth(), 1));
    }
  };

  const handleSelectVisit = (visit: MyShiftVisit) => {
    setSelectedVisitId(String(visit.id));
  };

  const goToToday = () => {
    const today = new Date();
    setViewMonth(new Date(today.getFullYear(), today.getMonth(), 1));
    setSelectedDate(today);
    setSelectedVisitId(null);
  };

  const handleMonthYearChange = (date: Date) => {
    const monthStart = new Date(date.getFullYear(), date.getMonth(), 1);
    setViewMonth(monthStart);
    setSelectedDate(date);
    setSelectedVisitId(null);
  };

  const shiftPeriod = (direction: -1 | 1) => {
    if (viewMode === 'week') {
      const nextDate = new Date(selectedDate);
      nextDate.setDate(selectedDate.getDate() + direction * 7);
      setSelectedDate(nextDate);
      setViewMonth(new Date(nextDate.getFullYear(), nextDate.getMonth(), 1));
      setSelectedVisitId(null);
      return;
    }

    setViewMonth((current) => addCalendarMonths(current, direction));
    setSelectedVisitId(null);
  };

  return (
    <div className="relative min-h-[320px]">
      {/* <DspShiftHubBack /> */}
      {isContentLoading ? (
        <ShiftCalendarSkeleton />
      ) : (
        <div className="flex flex-col gap-[15px] pb-[20px] lg:flex-row lg:items-start">
          <div className="min-w-0 flex-1">
            <CalendarCard className="rounded-[10px] overflow-hidden p-0! bg-white border border-mediumDarkBorder md:border-none dark:border-base200 dark:md:border-none dark:bg-base400">
              <div className="flex flex-col justify-between gap-3 rounded-t-[10px] md:flex-row lg:items-center lg:justify-between relative border-b border-b-mediumDarkBorder dark:border-b-base200 md:border md:border-mediumDarkBorder dark:md:border-base200 px-3 py-3 md:px-4 md:py-3">
                <div className="flex flex-wrap items-center gap-2 justify-between md:justify-start">
                  <div className="inline-flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      aria-label={t('calendar.aria.previousPeriod')}
                      onClick={() => shiftPeriod(-1)}
                      className="border border-mediumDarkBorder rounded-[10px] flex items-center justify-center cursor-pointer hover:bg-grey100 size-[36px] md:size-[44px] dark:border-base200 dark:hover:bg-base200"
                    >
                      <Icon
                        name="chevronDown"
                        className="size-full stroke-grey500 rotate-90 p-1 md:p-2"
                      />
                    </button>
                    <button
                      type="button"
                      onClick={goToToday}
                      className="cursor-pointer py-1 px-2 border border-mediumDarkBorder rounded-[10px] flex items-center justify-center min-w-[90px] text-[14px] text-grey500 hover:bg-grey100 h-[36px] md:h-[44px] dark:border-base200 dark:hover:bg-base200"
                    >
                      {t('calendar.today')}
                    </button>
                    <button
                      type="button"
                      aria-label={t('calendar.aria.nextPeriod')}
                      onClick={() => shiftPeriod(1)}
                      className="border border-mediumDarkBorder rounded-[10px] flex items-center justify-center cursor-pointer hover:bg-grey100 size-[36px] md:size-[44px] dark:border-base200 dark:hover:bg-base200"
                    >
                      <Icon
                        name="chevronDown"
                        className="size-full stroke-grey500 -rotate-90 p-1 ml-[2px] md:p-2 md:ml-0"
                      />
                    </button>
                    {searchOpen ? (
                      <div className="absolute top-[50%] translate-y-[-50%] left-[210px] leading-0 z-[4] w-[calc(100%_-_222px)] 2xl:w-[200px] 2xl:left-0 2xl:top-0 2xl:translate-y-0 2xl:relative">
                        <Icon
                          name="search"
                          strokeWidth="2"
                          className="size-[20px] absolute top-[10px] left-[10px] stroke-grey500"
                        />
                        <input
                          type="search"
                          autoFocus
                          value={searchQuery}
                          onChange={(event) =>
                            setSearchQuery(event.target.value)
                          }
                          onBlur={() => {
                            if (!searchQuery.trim()) setSearchOpen(false);
                          }}
                          placeholder={t('calendar.searchClient')}
                          className="inputRG h-[42px]! pl-[36px]! bg-white! dark:bg-base500!"
                        />
                      </div>
                    ) : (
                      <button
                        type="button"
                        aria-label={t('calendar.aria.searchClients')}
                        onClick={() => setSearchOpen(true)}
                        // className={toolbarIconBtnClass}
                        className="border border-mediumDarkBorder rounded-[10px] flex items-center justify-center cursor-pointer hover:bg-grey100 size-[36px] hidden md:size-[44px] md:flex dark:border-base200 dark:hover:bg-base200"
                      >
                        <Icon
                          name="search"
                          className="size-full p-2.5 stroke-grey500 stroke-[2px] md:stroke-[1px]"
                        />
                      </button>
                    )}
                  </div>

                  <MonthYearDropdown
                    value={viewMonth}
                    onChange={handleMonthYearChange}
                  />
                </div>

                <div className="inline-flex items-center gap-2 justify-between md:justify-start relative">
                  {searchOpen ? (
                    <div className="absolute bottom left-0 leading-0 z-[4] w-full">
                      <Icon
                        name="search"
                        strokeWidth="2"
                        className="size-[18px] absolute top-[8px] left-[10px] stroke-grey500"
                      />
                      <input
                        type="search"
                        autoFocus
                        value={searchQuery}
                        onChange={(event) => setSearchQuery(event.target.value)}
                        onBlur={() => {
                          if (!searchQuery.trim()) setSearchOpen(false);
                        }}
                        placeholder={t('calendar.searchClient')}
                        className="inputRG h-[36px]! pl-[34px]! bg-white! dark:bg-base500!"
                      />
                    </div>
                  ) : (
                    <button
                      type="button"
                      aria-label={t('calendar.aria.searchClients')}
                      onClick={() => setSearchOpen(true)}
                      // className={toolbarIconBtnClass}
                      className="border border-mediumDarkBorder rounded-[10px] flex items-center justify-center cursor-pointer hover:bg-grey100 size-[36px] md:size-[44px] md:hidden dark:border-base200 dark:hover:bg-base200"
                    >
                      <Icon
                        name="search"
                        className="size-full p-2.5 stroke-grey500 stroke-[2px] md:stroke-[1px]"
                      />
                    </button>
                  )}
                  <div className="flex items-center self-start rounded-[10px] border border-mediumDarkBorder h-[36px] p-[4px] md:p-[6px] md:h-auto lg:self-center dark:border-base200 dark:bg-base500">
                    {(['month', 'week', 'list'] as const).map((mode) => (
                      <button
                        key={mode}
                        type="button"
                        onClick={() => setViewMode(mode)}
                        className={clsx(
                          'rounded-[6px] px-4 text-[14px] capitalize min-w-[78px] text-center cursor-pointer py-1 md:py-1.25',
                          viewMode === mode
                            ? 'bg-dsp-cta text-on-brand'
                            : 'text-grey500'
                        )}
                      >
                        {t(`calendar.views.${mode}`)}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {!isContentLoading ? (
                <div className="">
                  {viewMode === 'month' ? (
                    <MonthGrid
                      dates={gridDates}
                      monthDate={viewMonth}
                      selectedDate={selectedDate}
                      selectedVisitId={selectedVisitId}
                      visitsByDay={visitsByDay}
                      onSelectDate={handleSelectDate}
                      onSelectVisit={handleSelectVisit}
                    />
                  ) : null}
                  {viewMode === 'week' ? (
                    <div className="p-3 rounded-b-[10px] md:border border-mediumDarkBorder md:border-t-0 dark:border-base200">
                      <WeekGrid
                        dates={gridDates}
                        selectedDate={selectedDate}
                        selectedVisitId={selectedVisitId}
                        visitsByDay={visitsByDay}
                        onSelectDate={handleSelectDate}
                        onSelectVisit={handleSelectVisit}
                      />
                    </div>
                  ) : null}
                  {viewMode === 'list' ? (
                    <div className="p-3 rounded-b-[10px] md:border border-mediumDarkBorder md:border-t-0 dark:border-base200">
                      <ListView
                        visits={monthVisits}
                        selectedVisitId={selectedVisitId}
                        onSelectVisit={(visit) => {
                          handleSelectVisit(visit);
                          const scheduleTs =
                            visit.scheduledStartAt ||
                            visit.startedAt ||
                            visit.createdAt;
                          if (scheduleTs) {
                            const date = new Date(scheduleTs);
                            setSelectedDate(date);
                            setViewMonth(
                              new Date(date.getFullYear(), date.getMonth(), 1)
                            );
                          }
                        }}
                      />
                    </div>
                  ) : null}
                </div>
              ) : null}
            </CalendarCard>
          </div>

          <div className="w-full shrink-0 space-y-[15px] lg:w-[300px]">
            <CalendarCard className="rounded-[8px] border border-mediumDarkBorder p-[14px] bg-white dark:border-base200 dark:bg-base400">
              <p className="text-[16px] font-semibold text-grey500 mb-[16px]">
                {formatFullSelectedDate(selectedDate)}
              </p>
              <div className="rounded-[8px] border border-mediumDarkBorder p-[10px] dark:border-base200">
                <div className="flex items-center justify-between">
                  <h3 className="text-[16px] font-semibold text-grey500">
                    {t('calendar.shiftDetails')}
                  </h3>
                  {selectedVisit ? (
                    <span className="text-[10px] leading-[10px] font-semibold text-dsp-link bg-dsp-cta/10 rounded-[5px] px-2 py-1.5">
                      {getShiftStatusLabel(selectedVisit)}
                    </span>
                  ) : null}
                </div>

                <DayShiftList
                  visits={selectedDayVisits}
                  selectedVisitId={
                    selectedVisit ? String(selectedVisit.id) : null
                  }
                  onSelectVisit={handleSelectVisit}
                />

                {selectedVisit && selectedClient ? (
                  <div className="mt-[16px]">
                    <div className="flex items-start gap-2">
                      <ClientAvatar
                        client={selectedClient}
                        size="lg"
                        className="size-[50px]!"
                      />
                      <div className="min-w-0 pt-1">
                        <p className="truncate text-[14px] font-semibold text-grey500">
                          {`${selectedClient.firstName} ${selectedClient.lastName}`.trim()}
                        </p>
                        <div className="text-[12px] text-grey400 flex mt-1">
                          <Icon
                            name="mapPin"
                            strokeWidth="2"
                            className="size-[18px] shrink-0 stroke-grey500 mr-1"
                          />
                          <span className="inline-block line-clamp-3">
                            {selectedClient.address ||
                              t('calendar.addressUnavailable')}
                          </span>
                        </div>
                      </div>
                    </div>

                    <div className="mt-[15px] pt-[15px] border-t-[1px] border-t-mediumDarkBorder dark:border-t-base200">
                      <DetailFieldRow
                        icon="calendaroutline"
                        label={t('calendar.visitType')}
                        value={serviceTypeLabel}
                      />
                      <DetailFieldRow
                        icon="phone"
                        label={t('calendar.primaryContact')}
                        value={
                          selectedClient.primaryContactName?.trim() ||
                          t('calendar.notAvailable')
                        }
                      />
                      <DetailFieldRow
                        icon="filetext"
                        label={t('calendar.notes')}
                        value={
                          selectedVisit.notes?.trim() || t('calendar.noNotes')
                        }
                      />
                    </div>

                    <button
                      type="button"
                      onClick={() => openShift(selectedVisit)}
                      className="w-full h-[38px] mt-[20px] cursor-pointer px-[14px] text-[12px] font-medium border-[1px] border-dsp-cta rounded-[10px] flex items-center justify-center bg-dsp-cta text-on-brand md:h-[42px]"
                    >
                      {t('calendar.viewShiftDetails')}
                    </button>
                  </div>
                ) : (
                  <div className="min-h-[200px] text-[14px] rounded-md border border-dashed border-mediumDarkBorder flex items-center justify-center p-3 text-center mt-[15px] dark:border-base200">
                    <span className="block w-[150px] max-w-full">
                      {t('calendar.noShiftsForDay')}
                    </span>
                  </div>
                )}
              </div>
            </CalendarCard>

            <div className="rounded-[8px] border border-mediumDarkBorder p-[14px] bg-white dark:bg-base400 dark:border-base200">
              <div className="rounded-[8px] border border-mediumDarkBorder p-[10px] dark:border-base200">
                <h3 className="text-[16px] font-semibold text-grey500 mb-[20px]">
                  {t('calendar.dailySummary')}
                </h3>
                <div className="">
                  <SummaryRow
                    icon="singleuser"
                    label={t('calendar.visitType')}
                    value={String(dailySummary.visitCount).padStart(2, '0')}
                  />
                  <SummaryRow
                    icon="filetext"
                    label={t('calendar.primaryContact')}
                    value={dailySummary.totalHours}
                  />
                  <SummaryRow
                    icon="filetext"
                    label={t('calendar.notes')}
                    value={String(dailySummary.notesCount)}
                  />
                </div>
                <button
                  type="button"
                  disabled={monthVisits.length === 0}
                  onClick={() =>
                    exportMonthShiftsCsv(filteredVisits, viewMonth)
                  }
                  className="w-full h-[38px] mt-[20px] cursor-pointer px-[14px] text-[12px] font-medium border-[1px] border-dsp-cta rounded-[10px] flex items-center justify-center bg-dsp-cta text-on-brand md:h-[42px]"
                >
                  {t('calendar.exportCalendar')}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
