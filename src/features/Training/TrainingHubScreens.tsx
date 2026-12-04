import { useMemo, useState } from 'react';

import megaphoneAnnouncementIcon from '@assets/svg/MegaphoneAnnouncement.png';
import EventsCalendar from '@features/admin/Events/components/EventsCalendar';
import CalendarToolbar from '@features/admin/ShiftScheduling/components/CalendarToolbar';
import { shiftSchedulingTokens as calendarTokens } from '@features/admin/ShiftScheduling/utils/shiftSchedulingTokens';
import {
  SupportTicketPriorityBadge,
  SupportTicketStatusBadge
} from '@features/admin/SupportTickets/components/SupportTicketBadge';
import { SupportTicketUserChip } from '@features/admin/SupportTickets/components/SupportTicketUserChip';
import {
  CATEGORY_LABELS,
  TEAM_LABELS
} from '@features/admin/SupportTickets/utils/display';
import {
  supportTicketAccent,
  supportTicketBackButtonClass,
  supportTicketEmptyPillClass,
  supportTicketPanelClass,
  supportTicketSectionLabel,
  supportTicketTabClass,
  supportTicketText,
  supportTicketTextMuted,
  supportTicketTextareaClass
} from '@features/admin/SupportTickets/utils/ui';
import { TRAINING_CONTENT_CATEGORIES } from '@features/admin/TrainingHub/utils/trainingHubShared';
import { resolveDspDashboardHeroBanner } from '@features/Caregiver/Dashboard/utils/dashboardHeroBanner';
import { dspDashboardTokens } from '@features/Caregiver/Dashboard/utils/dashboardTokens';
import DspShiftListFilters from '@features/Caregiver/HomeVisits/components/DspShiftListFilters';
import { dspShiftListTokens } from '@features/Caregiver/HomeVisits/utils/dspShiftListTokens';
import {
  EMPTY_SHIFT_LIST_FILTERS,
  type ShiftListFilterState
} from '@features/Caregiver/HomeVisits/utils/shiftListFilters';
import { DashboardCard as ShiftDashboardCard } from '@features/Caregiver/MyShift/components/MyShiftPrimitives';
import TrainingHubCategoryCards from '@features/TrainingHub/components/TrainingHubCategoryCards';
import TrainingHubContinueCard from '@features/TrainingHub/components/TrainingHubContinueCard';
import TrainingHubUpdatedCard from '@features/TrainingHub/components/TrainingHubUpdatedCard';
import TrainingHubWelcomeBanner from '@features/TrainingHub/components/TrainingHubWelcomeBanner';
import Button from '@lib/Common/Button';
import Icon from '@lib/Common/Icon';
import InputField from '@lib/Common/Input';
import Select from '@lib/Common/Select';
import { currentUser } from '@redux/ducks/user';
import clsx from 'clsx';
import { addDays, addMonths, format, subDays, subMonths } from 'date-fns';
import { useTranslation } from 'react-i18next';
import { useSelector } from 'react-redux';

import {
  formatDate,
  formatWeekday,
  getCurrentDateISO
} from '@/helper/dateUtils';

import type {
  CalendarEventItemDTO,
  CalendarViewMode
} from '@api/types/events.dto';
import type { TrainingContentDTO } from '@api/types/trainingHub.dto';

type HubPanelProps = {
  currentTargetId: string;
  onTargetClick: (targetId: string) => void;
};

const highlightClass = (targetId: string, currentTargetId: string) =>
  clsx(
    'transition-all duration-300',
    targetId === currentTargetId && 'relative z-10'
  );

const HERO_IMAGE = resolveDspDashboardHeroBanner(undefined);

const DEMO_TRAINING_UPDATED_AT = '2026-09-07T12:00:00.000Z';

const demoTrainingItem = (
  overrides: Partial<TrainingContentDTO> &
    Pick<TrainingContentDTO, 'id' | 'title' | 'contentType'>
): TrainingContentDTO => ({
  orgId: 'training-demo',
  category: 'PLATFORM_BASICS',
  shortDescription: '',
  audienceRoles: [],
  ownerName: 'RiverGrand',
  keywords: [],
  status: 'PUBLISHED',
  durationSeconds: null,
  launchPath: null,
  assetFileId: null,
  captionFileId: null,
  externalUrl: null,
  allowDownload: false,
  publishedAt: DEMO_TRAINING_UPDATED_AT,
  contentUpdatedAt: DEMO_TRAINING_UPDATED_AT,
  createdAt: DEMO_TRAINING_UPDATED_AT,
  updatedAt: DEMO_TRAINING_UPDATED_AT,
  createdBy: null,
  updatedBy: null,
  publishedBy: null,
  ...overrides
});

export const TrainingMainPanel = ({
  currentTargetId,
  onTargetClick
}: HubPanelProps) => {
  const { t } = useTranslation('dsp');
  const tokens = dspDashboardTokens;
  const user = useSelector(currentUser);
  const hour = new Date().getHours();
  const greeting =
    hour < 12
      ? t('dashboard.greetingMorning')
      : hour < 17
        ? t('dashboard.greetingAfternoon')
        : t('dashboard.greetingEvening');
  const firstName = user?.firstName || t('dashboard.greetingFallback');
  const todayDateKey = getCurrentDateISO();

  return (
    <div className="flex w-full min-w-0 max-w-full flex-col gap-4 pb-[14px] lg:gap-5">
      <section className="flex w-full min-w-0 max-w-full flex-col gap-4 rounded-[16px] border border-dsp-hub-panel-border bg-dsp-hub-shell p-4 text-card-foreground sm:gap-5 sm:p-5">
        {/* Match live Main: Hero → Clock In → Announcements */}
        <div
          id="main-hero"
          onClick={() => onTargetClick('main-hero')}
          className={clsx(
            'relative aspect-[2260/480] w-full shrink-0 cursor-pointer overflow-hidden bg-transparent',
            tokens.heroRadius,
            highlightClass('main-hero', currentTargetId)
          )}
        >
          <img
            src={HERO_IMAGE}
            alt=""
            aria-hidden
            className="absolute inset-0 h-full w-full rounded-[15px] object-cover object-left"
          />
          <div className="relative z-[1] flex h-full flex-col justify-center px-5 sm:px-11">
            <div className="flex max-w-[min(100%,520px)] flex-col gap-5 sm:max-w-[min(58%,520px)] sm:gap-6">
              <div>
                <h2 className="text-xl font-semibold leading-tight text-white sm:text-[32px]">
                  {greeting} {firstName}!
                </h2>
              </div>
              <button
                type="button"
                id="main-date-chip"
                onClick={(event) => {
                  event.stopPropagation();
                  onTargetClick('main-date-chip');
                }}
                className={clsx(
                  'flex w-fit max-w-full shrink-0 cursor-pointer items-center gap-2 rounded-lg bg-brand400 px-2 py-1.5 backdrop-blur-[2px] sm:px-3.5 sm:py-2',
                  highlightClass('main-date-chip', currentTargetId)
                )}
              >
                <Icon
                  name="calendaroutline"
                  strokeWidth="2"
                  className="icon-wrapper h-4 w-4 shrink-0 text-white sm:h-5 sm:w-5"
                />
                <div className="min-w-0 text-left">
                  <p className="truncate text-[11px] font-semibold capitalize leading-tight text-white sm:text-sm">
                    {formatDate(todayDateKey)}
                  </p>
                  <p className="truncate text-[9px] leading-tight text-white/90 sm:text-xs">
                    {formatWeekday(todayDateKey)}
                  </p>
                </div>
              </button>
            </div>
          </div>
        </div>

        <div
          id="main-clock-in-bar"
          onClick={() => onTargetClick('main-clock-in-bar')}
          className={clsx(
            'flex w-full cursor-pointer justify-start',
            highlightClass('main-clock-in-bar', currentTargetId)
          )}
        >
          <Button
            type="button"
            variant="none"
            title={t('myShift.clockIn')}
            onClick={() => onTargetClick('main-clock-in-bar')}
            icon={<Icon name="nextarrow" className="icon-wrapper h-4 w-4" />}
            parentClassName="w-full self-stretch md:w-auto md:self-start"
            className="h-[52px] min-h-[52px] w-full cursor-pointer rounded-xl bg-dsp-cta px-5 text-sm font-semibold text-on-brand hover:bg-dsp-cta/90 md:w-auto md:min-w-[200px]"
          />
        </div>

        <div
          id="main-announcements"
          onClick={() => onTargetClick('main-announcements')}
          className={clsx(
            'w-full min-w-0 cursor-pointer rounded-[14px] border border-dsp-hub-panel-border bg-dsp-hub-panel p-4 sm:p-5',
            highlightClass('main-announcements', currentTargetId)
          )}
        >
          <div className="mb-4 flex items-center gap-2.5">
            <img
              src={megaphoneAnnouncementIcon}
              alt=""
              aria-hidden
              className="size-10 shrink-0 rounded-[10px] bg-dsp-hub-accent-surface object-cover"
            />
            <div className="min-w-0">
              <h2 className="text-[18px] font-bold leading-tight text-foreground">
                {t('main.announcementsTitle')}
              </h2>
              <p className="mt-0.5 text-[13px] leading-snug text-muted-foreground">
                {t('main.announcementsSubtitle')}
              </p>
            </div>
          </div>
          <article className="box-border flex min-h-[156px] gap-3 rounded-[14px] border border-border bg-background/45 p-4 dark:bg-background">
            <div className="relative flex min-w-0 flex-1 flex-col">
              <span className="inline-flex w-fit max-w-full items-center truncate rounded-[6px] bg-peach-50 px-2 py-[3px] text-[10px] font-bold leading-none tracking-[0.02em] text-[#1F7A45] dark:bg-[#153A30] dark:text-[#6EE7B7]">
                {t('training.demo.announcementPriority')}
              </span>
              <h3 className="mt-2.5 line-clamp-2 text-[15px] font-bold leading-[1.25] text-foreground">
                {t('training.demo.announcementTitle')}
              </h3>
              <p className="mt-1 line-clamp-2 text-[12.5px] leading-[1.35] text-muted-foreground">
                {t('training.demo.announcementBody')}
              </p>
              <div className="mt-auto flex min-w-0 items-center gap-1.5 pt-2.5">
                <span className="inline-flex size-7 items-center justify-center rounded-full text-muted-foreground">
                  <svg
                    viewBox="0 0 24 24"
                    fill="none"
                    aria-hidden
                    className="size-[18px]"
                  >
                    <circle
                      cx="12"
                      cy="12"
                      r="9"
                      stroke="currentColor"
                      strokeWidth="1.75"
                    />
                    <circle cx="9" cy="10" r="1.15" fill="currentColor" />
                    <circle cx="15" cy="10" r="1.15" fill="currentColor" />
                    <path
                      d="M8.5 14.25c1.1 1.35 2.35 2s2.4-.65 3.5-2"
                      stroke="currentColor"
                      strokeWidth="1.75"
                      strokeLinecap="round"
                    />
                  </svg>
                </span>
                <span className="inline-flex h-7 items-center gap-1 rounded-full border border-border bg-card px-2 text-[12px] font-semibold text-foreground">
                  <Icon name="message" className="icon-wrapper size-3.5" />
                </span>
              </div>
            </div>
            <div
              className="h-[116px] w-[116px] shrink-0 self-start overflow-hidden rounded-[10px] border border-border bg-muted"
              aria-hidden
            />
          </article>
        </div>
      </section>
    </div>
  );
};

export const TrainingEventsPanel = ({
  currentTargetId,
  onTargetClick
}: HubPanelProps) => {
  const { t } = useTranslation(['dsp', 'events']);
  const [calendarViewMode, setCalendarViewMode] =
    useState<CalendarViewMode>('month');
  const [cursorDate, setCursorDate] = useState(() => new Date());
  const [selectedDate, setSelectedDate] = useState<Date | null>(
    () => new Date()
  );

  const events = useMemo<CalendarEventItemDTO[]>(() => {
    const start = new Date();
    start.setHours(10, 0, 0, 0);
    const end = new Date();
    end.setHours(11, 0, 0, 0);
    return [
      {
        id: 'training-demo-event',
        title: t('training.demo.sampleEvent'),
        description: t('training.demo.eventsSubtitle'),
        startsAt: start.toISOString(),
        endsAt: end.toISOString(),
        isAllDay: false,
        location: t('training.demo.sampleLocation'),
        reminder1Minutes: null,
        reminder2Minutes: null,
        targetAllUsers: true,
        announcementId: null,
        createdBy: null,
        creator: null,
        occurrenceDate: format(start, 'yyyy-MM-dd'),
        start: start.toISOString(),
        end: end.toISOString()
      }
    ];
  }, [t]);

  return (
    <div
      id="events-calendar-section"
      onClick={() => onTargetClick('events-calendar-section')}
      className={clsx(
        calendarTokens.pageShell,
        'cursor-pointer',
        highlightClass('events-calendar-section', currentTargetId)
      )}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="hidden text-xl font-semibold text-foreground md:block">
          {t('events:title')}
        </h1>
        <div className="flex flex-wrap gap-2">
          <Button
            id="events-sync-button"
            type="button"
            variant="outline"
            title={t('events:syncButton')}
            className={clsx(
              'h-12 whitespace-nowrap rounded-xl px-6!',
              highlightClass('events-sync-button', currentTargetId)
            )}
            onClick={(event) => {
              event.stopPropagation();
              onTargetClick('events-sync-button');
            }}
          />
          <Button
            type="button"
            variant="filled"
            title={t('events:createEvent')}
            icon={<Icon name="plus" className="h-4 w-4" />}
            isIconFirst
            className="h-12 whitespace-nowrap rounded-xl px-6!"
            onClick={(event) => {
              event.stopPropagation();
              onTargetClick('events-calendar-section');
            }}
          />
        </div>
      </div>

      <CalendarToolbar
        cursorDate={cursorDate}
        viewMode={calendarViewMode}
        onViewModeChange={setCalendarViewMode}
        onCursorDateChange={setCursorDate}
        onToday={() => setCursorDate(new Date())}
        onPrev={() =>
          setCursorDate((date) =>
            calendarViewMode === 'week' ? subDays(date, 7) : subMonths(date, 1)
          )
        }
        onNext={() =>
          setCursorDate((date) =>
            calendarViewMode === 'week' ? addDays(date, 7) : addMonths(date, 1)
          )
        }
      />

      <div className="grid min-h-[520px] flex-1 gap-4 overflow-hidden">
        <div className={calendarTokens.calendarColumn}>
          <EventsCalendar
            cursorDate={cursorDate}
            viewMode={calendarViewMode}
            events={events}
            selectedDate={selectedDate}
            onSelectDate={setSelectedDate}
            onSelectEvent={() => onTargetClick('events-calendar-section')}
          />
        </div>
      </div>
    </div>
  );
};

const IDLE_CURRENT_SHIFT_TARGETS = new Set([
  'current-shift-empty-section',
  'current-shift-add-time-entry',
  'current-shift-list',
  'sidebar-current-shift'
]);

export const TrainingCurrentShiftPanel = ({
  currentTargetId,
  onTargetClick
}: HubPanelProps) => {
  const { t } = useTranslation('dsp');
  const [shiftFilters, setShiftFilters] = useState<ShiftListFilterState>(
    EMPTY_SHIFT_LIST_FILTERS
  );
  const showRunningWorkspace =
    currentTargetId.startsWith('current-shift-') &&
    !IDLE_CURRENT_SHIFT_TARGETS.has(currentTargetId);

  if (showRunningWorkspace) {
    return (
      <div className="flex flex-col gap-4">
        <div className="flex items-center gap-3 rounded-2xl border border-border bg-card px-4 py-3.5 sm:px-5">
          <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-peach-50 text-dsp-link">
            <Icon name="singleuser" className="icon-wrapper h-5 w-5" />
          </span>
          <div className="min-w-0">
            <p className="text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
              {t('currentShift.clientLabel')}
            </p>
            <p className="truncate text-[17px] font-semibold leading-6 text-foreground sm:text-lg">
              {t('training.demo.runningClientName')}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <Icon name="backarrow" className="icon-wrapper h-4 w-4 shrink-0" />
          <h4 className="text-base font-semibold text-foreground">
            {t('newShift.editingShift')}
          </h4>
          <button
            type="button"
            id="current-shift-previous-session"
            onClick={() => onTargetClick('current-shift-previous-session')}
            className={clsx(
              'ml-auto cursor-pointer rounded-md px-2 py-1 text-sm font-medium text-primary hover:underline',
              highlightClass('current-shift-previous-session', currentTargetId)
            )}
          >
            {t('newShift.previousSessionReview.headerButton')}
          </button>
        </div>

        <div
          id="current-shift-notepad"
          onClick={() => onTargetClick('current-shift-notepad')}
          className={clsx(
            'cursor-pointer rounded-2xl border border-border bg-card p-4 sm:p-5',
            highlightClass('current-shift-notepad', currentTargetId)
          )}
        >
          <p className="text-13px font-semibold tracking-wide text-foreground sm:text-sm">
            {t('newShift.notepad.title')}
          </p>
          <div className="mt-3 min-h-[72px] rounded-xl border border-border bg-input-background px-3 py-2.5 text-sm text-muted-foreground">
            {t('newShift.notepad.placeholder')}
          </div>
          <p className="mt-2 text-xs text-muted-foreground">
            {t('newShift.notepad.helpText')}
          </p>
        </div>

        <div
          id="current-shift-checklist"
          onClick={() => onTargetClick('current-shift-checklist')}
          className={clsx(
            'cursor-pointer rounded-2xl border border-border bg-card p-4 sm:p-5',
            highlightClass('current-shift-checklist', currentTargetId)
          )}
        >
          <h4 className="text-13px font-semibold uppercase tracking-wider text-foreground sm:text-sm">
            {t('training.demo.carePlanChecklist')}
          </h4>
          <ul className="mt-3 space-y-2 text-sm text-foreground">
            <li className="rounded-lg border border-border bg-muted/20 px-3 py-2">
              {t('training.demo.checklistItem1')}
            </li>
            <li className="rounded-lg border border-border bg-muted/20 px-3 py-2">
              {t('training.demo.checklistItem2')}
            </li>
          </ul>
        </div>

        <div
          id="current-shift-ai-summary"
          onClick={() => onTargetClick('current-shift-ai-summary')}
          className={clsx(
            'cursor-pointer rounded-2xl border border-border bg-card p-4 sm:p-5',
            highlightClass('current-shift-ai-summary', currentTargetId)
          )}
        >
          <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap">
            <Button
              type="button"
              variant="outline"
              title={t('newShift.aiSummaryMode.append')}
              tooltip={t('newShift.aiSummaryMode.appendTooltip')}
              className="w-full rounded-10px font-medium! sm:w-auto"
            />
            <Button
              type="button"
              variant="filled"
              title={t('newShift.aiSummaryMode.rewrite')}
              tooltip={t('newShift.aiSummaryMode.rewriteTooltip')}
              className="w-full rounded-10px font-medium! sm:w-auto"
            />
          </div>
        </div>

        <div
          id="current-shift-notes"
          onClick={() => onTargetClick('current-shift-notes')}
          className={clsx(
            'cursor-pointer rounded-2xl border border-border bg-card p-4 sm:p-5',
            highlightClass('current-shift-notes', currentTargetId)
          )}
        >
          <p className="text-sm font-medium text-foreground">
            {t('newShift.shiftNotesLabel')}
          </p>
          <div className="mt-2 min-h-[100px] rounded-xl border border-border bg-input-background px-3 py-2.5 text-sm text-muted-foreground">
            {t('newShift.shiftSummaryLabel')}
          </div>
          <p className="mt-2 text-xs text-muted-foreground">
            {t('newShift.shiftSummaryHint')}
          </p>
        </div>

        <div
          id="current-shift-medical-visits"
          onClick={() => onTargetClick('current-shift-medical-visits')}
          className={clsx(
            'cursor-pointer rounded-2xl border border-border bg-card p-4 sm:p-5',
            highlightClass('current-shift-medical-visits', currentTargetId)
          )}
        >
          <h4 className="text-13px font-semibold tracking-wide text-foreground sm:text-sm">
            {t('newShift.medicalProfessionalVisits.title')}
          </h4>
          <p className="mt-2 text-sm text-muted-foreground">
            {t('newShift.medicalProfessionalVisits.empty')}
          </p>
          <Button
            type="button"
            variant="outline"
            title={t('newShift.medicalProfessionalVisits.addTitle')}
            className="mt-3 w-full rounded-10px font-medium! sm:w-auto"
          />
        </div>

        <div
          id="current-shift-review-plans"
          onClick={() => onTargetClick('current-shift-review-plans')}
          className={clsx(
            'cursor-pointer flex flex-col gap-3 rounded-2xl border border-border bg-card p-4 sm:flex-row sm:flex-wrap sm:p-5',
            highlightClass('current-shift-review-plans', currentTargetId)
          )}
        >
          <Button
            type="button"
            variant="outline"
            title={t('newShift.reviewCarePlan')}
            className="w-full rounded-10px font-medium! sm:w-auto"
          />
          <Button
            type="button"
            variant="outline"
            title={t('newShift.reviewRiskPlan')}
            className="w-full rounded-10px font-medium! sm:w-auto"
          />
        </div>

        <div
          id="current-shift-report-incident"
          onClick={() => onTargetClick('current-shift-report-incident')}
          className={clsx(
            'cursor-pointer rounded-2xl border border-border bg-card p-4 sm:p-5',
            highlightClass('current-shift-report-incident', currentTargetId)
          )}
        >
          <Button
            type="button"
            variant="none"
            title={t('newShift.sections.reportIncident')}
            icon={
              <Icon
                name="alerttriangle"
                className="icon-wrapper h-4 w-4 text-current"
              />
            }
            isIconFirst
            className="w-full rounded-10px! border-0! bg-dsp-shift-yellow font-medium! text-[#111827]! sm:w-auto"
          />
        </div>

        <div
          id="current-shift-photo"
          onClick={() => onTargetClick('current-shift-photo')}
          className={clsx(
            'cursor-pointer rounded-2xl border border-border bg-card p-4 sm:p-5',
            highlightClass('current-shift-photo', currentTargetId)
          )}
        >
          <h4 className="text-13px font-semibold uppercase tracking-wider text-foreground sm:text-sm">
            {t('newShift.sections.photo')}
          </h4>
          <div className="mt-3 flex min-h-[120px] flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-border bg-muted/20 text-sm text-muted-foreground">
            <Icon name="imagesvg" className="icon-wrapper h-8 w-8" />
            <span>{t('training.demo.photoHint')}</span>
          </div>
        </div>

        <div
          id="current-shift-clock-out"
          onClick={() => onTargetClick('current-shift-clock-out')}
          className={clsx(
            'cursor-pointer rounded-2xl border border-border bg-card p-4 sm:p-5',
            highlightClass('current-shift-clock-out', currentTargetId)
          )}
        >
          <Button
            type="button"
            variant="none"
            title={t('myShift.clockOut')}
            className="w-full rounded-10px bg-dsp-cta font-medium! text-on-brand sm:w-auto"
          />
          <p className="mt-2 text-xs text-muted-foreground">
            {t('training.demo.clockOutHint')}
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div
        id="current-shift-empty-section"
        onClick={() => onTargetClick('current-shift-empty-section')}
        className={clsx(
          'cursor-pointer',
          highlightClass('current-shift-empty-section', currentTargetId)
        )}
      >
        <ShiftDashboardCard className="flex flex-col items-start gap-3">
          <h1 className="text-[18px] font-semibold text-grey500">
            {t('currentShift.noActiveTitle')}
          </h1>
          <p className="text-[13px] text-grey400">
            {t('currentShift.noActiveSubtitle')}
          </p>
          <div className="flex w-full flex-col gap-3 sm:flex-row sm:flex-wrap">
            <Button
              id="current-shift-add-time-entry"
              type="button"
              variant="none"
              title={t('timeEntry.addTimeEntry')}
              onClick={(event) => {
                event.stopPropagation();
                onTargetClick('current-shift-add-time-entry');
              }}
              className={clsx(
                'h-10 rounded-lg bg-dsp-cta px-5 text-sm font-semibold text-on-brand hover:bg-dsp-cta/90',
                highlightClass('current-shift-add-time-entry', currentTargetId)
              )}
            />
            <Button
              type="button"
              variant="outline"
              title={t('currentShift.backToMain')}
              className="h-10 rounded-lg px-5 text-sm font-semibold"
            />
          </div>
        </ShiftDashboardCard>
      </div>

      <div
        id="current-shift-list"
        onClick={() => onTargetClick('current-shift-list')}
        className={clsx(
          'cursor-pointer',
          highlightClass('current-shift-list', currentTargetId)
        )}
      >
        <div className="mb-[10px]">
          <DspShiftListFilters
            filters={shiftFilters}
            onChange={setShiftFilters}
          />
        </div>
        <div className="lg:rounded-[10px] lg:border lg:border-mediumDarkBorder lg:bg-white lg:p-[20px] dark:lg:border-base200 dark:lg:bg-base400">
          <h3 className="mb-3 hidden text-[16px] font-semibold text-grey500 lg:block">
            {t('shifts.title')}
          </h3>
          <div className="grid grid-cols-1 gap-[10px] sm:grid-cols-2 lg:grid-cols-1 lg:gap-[30px]">
            <article className="hidden lg:block">
              <div className="flex">
                <div className="relative flex w-[20%] items-center gap-[10px] pr-5 before:absolute before:top-0 before:right-0 before:h-full before:w-px before:bg-mediumDarkBorder before:content-[''] xl:pr-10 dark:before:bg-base200">
                  <div className={dspShiftListTokens.avatar} aria-hidden>
                    SC
                  </div>
                  <div className="min-w-0">
                    <h4 className="truncate text-[14px] leading-[18px] font-semibold text-grey500">
                      {t('training.demo.runningClientName')}
                    </h4>
                  </div>
                </div>
                <div className="relative flex w-[23%] items-center px-5 before:absolute before:top-0 before:right-0 before:h-full before:w-px before:bg-mediumDarkBorder before:content-[''] xl:px-10 dark:before:bg-base200">
                  <div className="space-y-[7px]">
                    <div className="flex items-start gap-2">
                      <Icon
                        name="calendaroutline"
                        strokeWidth="1"
                        className="relative top-[1px] size-[16px] shrink-0 stroke-grey500"
                      />
                      <p className="text-[12px] text-grey500">
                        {t('training.demo.sampleVisitDate', {
                          defaultValue: 'Yesterday'
                        })}
                      </p>
                    </div>
                    <div className="flex items-start gap-2">
                      <Icon
                        name="clock"
                        className="relative top-[1px] size-[16px] shrink-0 stroke-grey500"
                      />
                      <p className="text-[12px] text-grey500">4 hours</p>
                    </div>
                  </div>
                </div>
                <div className="relative inline-flex w-[26%] items-center px-5 before:absolute before:top-0 before:right-0 before:h-full before:w-px before:bg-mediumDarkBorder before:content-[''] xl:px-10 dark:before:bg-base200">
                  <div className="flex items-start gap-2">
                    <Icon
                      name="mapPin"
                      className="relative top-[1px] size-[16px] shrink-0 stroke-grey500"
                    />
                    <p className="text-[12px] text-grey500">
                      {t('training.demo.sampleLocation')}
                    </p>
                  </div>
                </div>
                <div className="inline-flex w-[31%] items-center justify-between">
                  <div className="inline-block w-full pl-5 text-center xl:pl-10">
                    <span
                      className={clsx(
                        dspShiftListTokens.statusBadge,
                        'bg-peach-50 text-dsp-link ring-1 ring-dsp-cta/10 dark:bg-dsp-qa-shift-circle/60 dark:text-dsp-link/85 dark:ring-dsp-link/15'
                      )}
                    >
                      {t('shifts.listRow.completed')}
                    </span>
                  </div>
                  <div className="inline-block shrink-0 pl-5 xl:pl-10">
                    <button
                      type="button"
                      className="h-[34px] w-[120px] cursor-pointer rounded-[6px] border border-mediumDarkBorder px-[10px] py-[2px] text-[12px] font-medium text-grey500 dark:border-base200 dark:bg-base500"
                    >
                      {t('shifts.listRow.viewDetails')}
                    </button>
                  </div>
                </div>
              </div>
            </article>
            <article className="rounded-[8px] border border-mediumDarkBorder bg-white p-[16px] lg:hidden dark:border-base200 dark:bg-base400">
              <div className="mb-[15px] flex items-start gap-[10px]">
                <div className={dspShiftListTokens.avatar} aria-hidden>
                  SC
                </div>
                <div className="min-w-0">
                  <h4 className="truncate text-[14px] font-semibold text-grey500">
                    {t('training.demo.runningClientName')}
                  </h4>
                  <p className="mt-1 text-[12px] text-grey500">
                    {t('training.demo.sampleCompletedVisit')}
                  </p>
                </div>
              </div>
              <button
                type="button"
                className="h-[34px] w-full rounded-[6px] border border-mediumDarkBorder px-[10px] py-[2px] text-[12px] font-medium text-grey500 dark:border-base200 dark:bg-base500"
              >
                {t('shifts.listRow.viewDetails')}
              </button>
            </article>
          </div>
        </div>
      </div>
    </div>
  );
};

export const TrainingHubPanel = ({
  currentTargetId,
  onTargetClick
}: HubPanelProps) => {
  const { t } = useTranslation(['dsp', 'trainingHubLearner', 'trainingHub']);
  const walkthroughItem = useMemo(
    () =>
      demoTrainingItem({
        id: 'demo-walkthrough',
        title: t('training.demo.hubWalkthroughTitle', {
          defaultValue: 'DSP Platform Walkthrough'
        }),
        contentType: 'SELF_GUIDED',
        shortDescription: t('training.demo.hubLaunchHint')
      }),
    [t]
  );
  const videoItem = useMemo(
    () =>
      demoTrainingItem({
        id: 'demo-video',
        title: t('training.demo.hubVideoTitle', {
          defaultValue: 'Training Test'
        }),
        contentType: 'VIDEO',
        contentUpdatedAt: '2026-09-10T12:00:00.000Z'
      }),
    [t]
  );
  const categoryOptions = useMemo(
    () => [
      { label: t('trainingHubLearner:filters.allCategories'), value: '' },
      ...TRAINING_CONTENT_CATEGORIES.map((value) => ({
        label: t(`trainingHub:categories.${value}`),
        value
      }))
    ],
    [t]
  );

  return (
    <div className="flex w-full min-w-0 max-w-full flex-col gap-5 pb-10">
      <header
        id="training-hub-search"
        onClick={() => onTargetClick('training-hub-search')}
        className={clsx(
          'cursor-pointer rounded-2xl border border-border bg-dsp-hub-panel p-4 sm:p-5',
          highlightClass('training-hub-search', currentTargetId)
        )}
      >
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
          <div className="min-w-0 flex-1">
            <InputField
              type="search"
              placeholder={t('trainingHubLearner:searchPlaceholder')}
              aria-label={t('trainingHubLearner:searchPlaceholder')}
              parentClassName="w-full"
              value=""
              onChange={() => undefined}
            />
          </div>
          <div className="relative z-20 w-full sm:w-[13.5rem] sm:shrink-0">
            <Select
              options={categoryOptions}
              value={categoryOptions[0]}
              parentClassName="w-full"
              portalRootId
            />
          </div>
        </div>
      </header>

      <div
        id="training-hub-welcome"
        onClick={() => onTargetClick('training-hub-welcome')}
        className={clsx(
          'cursor-pointer',
          highlightClass('training-hub-welcome', currentTargetId)
        )}
      >
        <TrainingHubWelcomeBanner />
      </div>

      <div
        id="training-hub-categories"
        onClick={() => onTargetClick('training-hub-categories')}
        className={clsx(
          'cursor-pointer',
          highlightClass('training-hub-categories', currentTargetId)
        )}
      >
        <TrainingHubCategoryCards
          activeType=""
          onSelect={() => onTargetClick('training-hub-categories')}
        />
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <section
          id="training-hub-continue"
          onClick={() => onTargetClick('training-hub-continue')}
          className={clsx(
            'cursor-pointer rounded-2xl border border-border bg-dsp-hub-panel p-4 sm:p-5',
            highlightClass('training-hub-continue', currentTargetId)
          )}
        >
          <h2 className="mb-4 text-lg font-semibold text-foreground">
            {t('trainingHubLearner:sections.continueLearning')}
          </h2>
          <TrainingHubContinueCard
            item={walkthroughItem}
            percent={13}
            ctaLabel={t('trainingHubLearner:actions.continue')}
            onContinue={() => onTargetClick('training-hub-continue')}
          />
        </section>

        <section className="rounded-2xl border border-border bg-dsp-hub-panel p-4 sm:p-5">
          <h2 className="mb-4 text-lg font-semibold text-foreground">
            {t('trainingHubLearner:sections.recentlyViewed')}
          </h2>
          <ul className="flex flex-col gap-2">
            {[videoItem, walkthroughItem].map((item) => (
              <li
                key={item.id}
                className="flex items-center gap-3 rounded-xl px-2 py-2.5"
              >
                <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-dsp-hub-accent-surface">
                  <Icon
                    name={
                      item.contentType === 'VIDEO'
                        ? 'circleplay'
                        : 'graduationcap'
                    }
                    className="icon-wrapper h-4 w-4 stroke-dsp-hub-link"
                  />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-semibold text-foreground">
                    {item.title}
                  </span>
                  <span className="mt-0.5 block truncate text-xs text-muted-foreground">
                    {t(`trainingHubLearner:filters.${item.contentType}`)}
                  </span>
                </span>
              </li>
            ))}
          </ul>
        </section>
      </div>

      <section
        id="training-hub-launch"
        onClick={() => onTargetClick('training-hub-launch')}
        className={clsx(
          'cursor-pointer rounded-2xl border border-border bg-dsp-hub-panel p-4 sm:p-5',
          highlightClass('training-hub-launch', currentTargetId)
        )}
      >
        <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <h2 className="text-lg font-semibold text-foreground">
            {t('trainingHubLearner:sections.recent')}
          </h2>
          <div className="flex flex-wrap gap-2">
            {['', 'VIDEO', 'SELF_GUIDED', 'SOP_GUIDE', 'QUICK_RESOURCE'].map(
              (value) => (
                <span
                  key={value || 'all'}
                  className={
                    value === ''
                      ? 'rounded-full bg-primarybtn px-3.5 py-1.5 text-sm font-semibold text-white'
                      : 'rounded-full border border-border bg-background px-3.5 py-1.5 text-sm font-medium text-foreground'
                  }
                >
                  {value
                    ? t(`trainingHubLearner:filters.${value}`)
                    : t('trainingHubLearner:filters.all')}
                </span>
              )
            )}
          </div>
        </div>
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
          <TrainingHubUpdatedCard
            item={walkthroughItem}
            ctaLabel={t('trainingHubLearner:actions.start')}
            onSelfGuided={() => onTargetClick('training-hub-launch')}
          />
        </div>
      </section>

      <section className="flex flex-col gap-4 rounded-2xl border border-border bg-dsp-hub-accent-surface p-5 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex min-w-0 items-start gap-3">
          <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-dsp-hub-panel text-lg font-semibold text-dsp-hub-link">
            ?
          </span>
          <div className="min-w-0">
            <h2 className="text-base font-semibold text-foreground">
              {t('trainingHubLearner:support.title')}
            </h2>
            <p className="mt-1 text-sm text-muted-foreground">
              {t('trainingHubLearner:support.bannerBody')}
            </p>
          </div>
        </div>
        <div className="flex flex-wrap gap-2 sm:shrink-0">
          <span className="inline-flex h-10 items-center justify-center rounded-lg border border-border bg-dsp-hub-panel px-4 text-sm font-semibold text-foreground">
            {t('trainingHubLearner:actions.viewFaq')}
          </span>
          <span className="inline-flex h-10 items-center justify-center rounded-lg bg-primarybtn px-4 text-sm font-semibold text-white">
            {t('trainingHubLearner:actions.contactSupport')}
          </span>
        </div>
      </section>
    </div>
  );
};

export const TrainingTicketsPanel = ({
  currentTargetId,
  onTargetClick
}: HubPanelProps) => {
  const { t } = useTranslation(['dsp', 'supportTickets']);
  const user = useSelector(currentUser);
  const requesterName =
    [user?.firstName, user?.lastName].filter(Boolean).join(' ').trim() ||
    t('training.modules.my-tickets');
  const showDetail =
    currentTargetId === 'my-tickets-open' ||
    currentTargetId === 'my-tickets-reply';

  if (showDetail) {
    return (
      <div className="flex flex-1 flex-col p-4 md:p-6">
        <button
          type="button"
          className={supportTicketBackButtonClass}
          onClick={() => onTargetClick('my-tickets-list')}
        >
          <Icon name="backarrow" className="icon-wrapper h-4 w-4" />
          {t('supportTickets:detail.backToQueue')}
        </button>

        <div
          id="my-tickets-open"
          onClick={() => onTargetClick('my-tickets-open')}
          className={clsx(
            'mb-4 cursor-pointer',
            highlightClass('my-tickets-open', currentTargetId)
          )}
        >
          <div className="flex flex-wrap items-center gap-2">
            <h1 className={`text-2xl font-semibold ${supportTicketText}`}>
              RG-1042
            </h1>
            <SupportTicketStatusBadge status="OPEN" />
            <SupportTicketPriorityBadge priority="MEDIUM" />
          </div>
          <p className={`mt-1 text-base font-medium ${supportTicketText}`}>
            {t('training.demo.sampleTicketTitle')}
          </p>
          <p className={`mt-1 text-sm ${supportTicketTextMuted}`}>
            {requesterName} · {t('supportTickets:teams.SUPPORT')}
          </p>
        </div>

        <div className="grid min-h-0 grid-cols-1 gap-6 xl:grid-cols-[320px_1fr]">
          <div className={`space-y-4 p-4 ${supportTicketPanelClass}`}>
            <h2 className={`text-sm font-semibold ${supportTicketText}`}>
              {t('supportTickets:detail.summary')}
            </h2>
            <dl className="space-y-3.5 text-sm">
              <div>
                <dt className={supportTicketSectionLabel}>
                  {t('supportTickets:detail.assignee')}
                </dt>
                <dd className="mt-1.5">
                  <span className={supportTicketEmptyPillClass}>
                    {t('supportTickets:queue.unassigned')}
                  </span>
                </dd>
              </div>
              <div>
                <dt className={supportTicketSectionLabel}>
                  {t('supportTickets:detail.requester')}
                </dt>
                <dd className="mt-1.5">
                  <SupportTicketUserChip name={requesterName} />
                </dd>
              </div>
            </dl>
            <div className="border-t border-border pt-4">
              <h3 className={`mb-3 text-sm font-semibold ${supportTicketText}`}>
                {t('supportTickets:detail.attachments')}
              </h3>
              <div className="flex w-full flex-col items-center justify-center rounded-xl border-2 border-dashed border-border bg-card px-3 py-4 text-center text-sm">
                <span className="mb-2 flex h-10 w-10 items-center justify-center rounded-full bg-dsp-cta/10 text-dsp-cta">
                  <Icon name="upload" className="icon-wrapper h-5 w-5" />
                </span>
                <p className={supportTicketText}>
                  {t('supportTickets:detail.dragDropAttachments')}
                </p>
              </div>
            </div>
          </div>

          <div className={`flex min-h-0 flex-col ${supportTicketPanelClass}`}>
            <div className="flex shrink-0 flex-wrap gap-1 border-b border-border px-2">
              <span
                className={clsx(
                  '-mb-px px-4 py-3 text-sm font-medium',
                  supportTicketTabClass(false)
                )}
              >
                {t('supportTickets:detail.description')}
              </span>
              <span
                className={clsx(
                  '-mb-px px-4 py-3 text-sm font-medium',
                  supportTicketTabClass(true)
                )}
              >
                {t('supportTickets:detail.conversation')}
              </span>
              <span
                className={clsx(
                  '-mb-px px-4 py-3 text-sm font-medium',
                  supportTicketTabClass(false)
                )}
              >
                {t('supportTickets:detail.helpChat')}
              </span>
            </div>
            <div className="flex min-h-0 flex-1 flex-col gap-4 p-4">
              <p className={`text-sm ${supportTicketTextMuted}`}>
                {t('training.demo.ticketsOpenHint')}
              </p>
              <div
                id="my-tickets-reply"
                onClick={() => onTargetClick('my-tickets-reply')}
                className={clsx(
                  'mt-auto cursor-pointer',
                  highlightClass('my-tickets-reply', currentTargetId)
                )}
              >
                <textarea
                  readOnly
                  className={supportTicketTextareaClass}
                  placeholder={t('supportTickets:detail.replyPlaceholder', {
                    defaultValue: t('training.demo.ticketsReplyPlaceholder')
                  })}
                  rows={3}
                />
                <div className="mt-3 flex justify-end">
                  <Button
                    type="button"
                    variant="none"
                    title={t('supportTickets:detail.sendReply', {
                      defaultValue: t('training.demo.sendReply')
                    })}
                    className="h-10 rounded-lg bg-dsp-cta px-5 text-sm font-semibold text-on-brand"
                  />
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-1 flex-col p-4 md:p-6">
      <div className="mb-6 flex items-center gap-3">
        <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-dsp-cta/10 text-dsp-cta ring-1 ring-inset ring-dsp-cta/20">
          <Icon
            name="supportticket"
            className="icon-wrapper h-5 w-5 text-current"
          />
        </span>
        <div>
          <h1 className={`text-2xl font-semibold ${supportTicketText}`}>
            {t('supportTickets:queue.myTitle')}
          </h1>
          <p className={`mt-0.5 text-sm ${supportTicketTextMuted}`}>
            {t('supportTickets:queue.mySubtitle')}
          </p>
        </div>
      </div>

      <div
        id="my-tickets-list"
        onClick={() => onTargetClick('my-tickets-list')}
        className={clsx(
          'cursor-pointer',
          highlightClass('my-tickets-list', currentTargetId)
        )}
      >
        <div className="mb-4 flex w-full flex-wrap items-center gap-3 rounded-2xl border border-border bg-card p-3">
          <div className="min-w-55 flex-1">
            <InputField
              type="search"
              placeholder={t('supportTickets:queue.searchPlaceholder')}
              icon="search"
              iconFirst
              iconClassName="text-muted-foreground"
              parentClassName="w-full"
              value=""
              onChange={() => undefined}
            />
          </div>
          {[
            t('supportTickets:queue.allStatuses'),
            t('supportTickets:queue.allPriorities'),
            t('supportTickets:queue.allCategories'),
            t('supportTickets:queue.allTeams')
          ].map((label) => (
            <div key={label} className="w-full min-w-40 sm:w-44">
              <Select
                options={[{ label, value: '' }]}
                value={{ label, value: '' }}
                placeholder={label}
                className="rounded-xl!"
                parentClassName="!gap-0"
                portalRootId
              />
            </div>
          ))}
        </div>

        <div className="overflow-x-auto rounded-2xl border border-border bg-card">
          <table className="w-full min-w-[880px] text-left text-sm">
            <thead className="bg-muted">
              <tr className={supportTicketTextMuted}>
                <th className="px-4 py-3 font-semibold">
                  {t('supportTickets:columns.ticketId')}
                </th>
                <th className="px-4 py-3 font-semibold">
                  {t('supportTickets:columns.subject')}
                </th>
                <th className="px-4 py-3 font-semibold">
                  {t('supportTickets:columns.status')}
                </th>
                <th className="px-4 py-3 font-semibold">
                  {t('supportTickets:columns.priority')}
                </th>
                <th className="px-4 py-3 font-semibold">
                  {t('supportTickets:columns.category')}
                </th>
                <th className="px-4 py-3 font-semibold">
                  {t('supportTickets:columns.team')}
                </th>
                <th className="px-4 py-3 font-semibold">
                  {t('supportTickets:columns.requester')}
                </th>
                <th className="px-4 py-3" />
              </tr>
            </thead>
            <tbody>
              <tr className="border-t border-border bg-card hover:bg-dsp-cta/5">
                <td className="px-4 py-3">
                  <button
                    type="button"
                    className={clsx('tabular-nums', supportTicketAccent)}
                    onClick={() => onTargetClick('my-tickets-open')}
                  >
                    RG-1042
                  </button>
                </td>
                <td className="px-4 py-3">
                  <button
                    type="button"
                    className="line-clamp-2 max-w-[280px] cursor-pointer text-left font-medium text-foreground"
                    onClick={() => onTargetClick('my-tickets-open')}
                  >
                    {t('training.demo.sampleTicketTitle')}
                  </button>
                </td>
                <td className="px-4 py-3">
                  <SupportTicketStatusBadge status="OPEN" />
                </td>
                <td className="px-4 py-3">
                  <SupportTicketPriorityBadge priority="MEDIUM" />
                </td>
                <td className="px-4 py-3 text-foreground">
                  {t('supportTickets:categories.GENERAL_SUPPORT', {
                    defaultValue: CATEGORY_LABELS.GENERAL_SUPPORT
                  })}
                </td>
                <td className="px-4 py-3 text-foreground">
                  {t('supportTickets:teams.SUPPORT', {
                    defaultValue: TEAM_LABELS.SUPPORT
                  })}
                </td>
                <td className="px-4 py-3">
                  <SupportTicketUserChip name={requesterName} />
                </td>
                <td className="px-4 py-3">
                  <Button
                    type="button"
                    variant="outline"
                    title={t('supportTickets:queue.view')}
                    className="h-8 rounded-lg px-3 text-xs"
                    onClick={() => onTargetClick('my-tickets-open')}
                  />
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
