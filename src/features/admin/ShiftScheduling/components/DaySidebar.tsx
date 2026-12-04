import { useState } from 'react';

import Button from '@lib/Common/Button';
import ComingSoonModal from '@lib/Common/ComingSoonModal';
import Icon from '@lib/Common/Icon';
import { format } from 'date-fns';
import { useTranslation } from 'react-i18next';

import { formatShiftTimeRange, isPastDate } from '../utils/dateHelpers';
import { SCHEDULE_SHIFT_CREATE_ENABLED } from '../utils/scheduleCreateGate';
import { shiftSchedulingTokens } from '../utils/shiftSchedulingTokens';

import type { SchedulingScopeMode } from '../types';
import type { CalendarEventDTO } from '@api/types/shiftSchedule.dto';

type Props = {
  scopeMode: SchedulingScopeMode;
  hasScope: boolean;
  selectedDate: Date | null;
  dayEvents: CalendarEventDTO[];
  selectedEvent: CalendarEventDTO | null;
  showNewScheduleButton: boolean;
  onCreateSchedule: () => void;
  onSelectEvent: (event: CalendarEventDTO) => void;
  onOpenClientCalendar?: (clientId: string, occurrenceDate: string) => void;
};

function SidebarNewScheduleButton({
  onCreateSchedule
}: {
  onCreateSchedule: () => void;
}) {
  const { t } = useTranslation('shiftScheduling');
  const [comingSoonOpen, setComingSoonOpen] = useState(false);

  return (
    <div className={shiftSchedulingTokens.sidebarFooter}>
      <Button
        type="button"
        variant="filled"
        title={t('drawer.title')}
        onClick={() => {
          if (!SCHEDULE_SHIFT_CREATE_ENABLED) {
            setComingSoonOpen(true);
            return;
          }
          onCreateSchedule();
        }}
        icon={<Icon name="plus" className="h-4 w-4" />}
        isIconFirst
        className="w-full"
      />
      <ComingSoonModal
        isOpen={comingSoonOpen}
        onClose={() => setComingSoonOpen(false)}
        title={t('comingSoon.title')}
        message={t('comingSoon.message')}
      />
    </div>
  );
}

export default function DaySidebar({
  scopeMode,
  hasScope,
  selectedDate,
  dayEvents,
  selectedEvent,
  showNewScheduleButton,
  onCreateSchedule,
  onSelectEvent,
  onOpenClientCalendar
}: Props) {
  const { t } = useTranslation('shiftScheduling');

  if (!hasScope) {
    return (
      <aside className={shiftSchedulingTokens.sidebar}>
        <div className={shiftSchedulingTokens.sidebarScroll}>
          <p className="text-sm text-muted-foreground">
            {t('daySidebar.selectScope')}
          </p>
        </div>
      </aside>
    );
  }

  if (!selectedDate) {
    return (
      <aside className={shiftSchedulingTokens.sidebar}>
        <div className={shiftSchedulingTokens.sidebarScroll}>
          <p className="text-sm text-muted-foreground">
            {t('daySidebar.selectDay')}
          </p>
        </div>
        {showNewScheduleButton ? (
          <SidebarNewScheduleButton onCreateSchedule={onCreateSchedule} />
        ) : null}
      </aside>
    );
  }

  const totalHours = dayEvents.reduce((acc, ev) => {
    if (!ev.start || !ev.end) return acc;
    const ms = new Date(ev.end).getTime() - new Date(ev.start).getTime();
    return acc + ms / (1000 * 60 * 60);
  }, 0);

  const pastDay = isPastDate(selectedDate);

  return (
    <aside className={shiftSchedulingTokens.sidebar}>
      <div className={shiftSchedulingTokens.sidebarScroll}>
        <h3 className="text-base font-semibold leading-snug text-foreground sm:text-lg">
          {format(selectedDate, 'EEEE, MMM d, yyyy')}
        </h3>

        {pastDay ? (
          <p className="mt-2 text-xs text-muted-foreground">
            {t('daySidebar.pastDateViewOnly')}
          </p>
        ) : null}

        <div className="mt-3 rounded-lg border border-border bg-muted/20 p-3">
          <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
            {t('daySidebar.dailySummary')}
          </p>
          <dl className="mt-2 space-y-1 text-sm">
            <div className="flex justify-between">
              <dt>{t('daySidebar.visits')}</dt>
              <dd>{dayEvents.length}</dd>
            </div>
            <div className="flex justify-between">
              <dt>{t('daySidebar.totalHours')}</dt>
              <dd>{totalHours.toFixed(1)}h</dd>
            </div>
          </dl>
        </div>

        {dayEvents.length === 0 ? (
          <p className="mt-3 text-sm text-muted-foreground">
            {t('daySidebar.noShifts')}
          </p>
        ) : (
          <div className="mt-3 space-y-2">
            <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
              {t('daySidebar.shifts')}
            </p>
            {dayEvents.map((event) => {
              const isActive = selectedEvent?.id === event.id;
              const primarySlot =
                event.slots.find((s) => s.slotOrder === 1) ?? event.slots[0];
              return (
                <button
                  key={event.id}
                  type="button"
                  onClick={() => onSelectEvent(event)}
                  className={`w-full rounded-lg border px-3 py-2 text-left transition-colors ${
                    isActive
                      ? 'border-primary/40 bg-primary/10'
                      : 'border-border bg-background hover:bg-muted/30'
                  }`}
                >
                  <p className="text-sm font-medium text-foreground">
                    {scopeMode === 'dsp'
                      ? event.clientName
                      : primarySlot?.dspName}
                  </p>
                  <p className="mt-0.5 text-xs text-muted-foreground">
                    {formatShiftTimeRange(
                      event.start,
                      event.end,
                      t('common.nextDaySuffix')
                    )}
                  </p>
                </button>
              );
            })}
          </div>
        )}

        {selectedEvent && scopeMode === 'client' && selectedEvent.scheduleId ? (
          <div className="mt-3 flex flex-wrap gap-2">
            <Button
              type="button"
              variant="outline"
              title={t('daySidebar.viewDetails')}
              onClick={() => onSelectEvent(selectedEvent)}
              className="w-full"
            />
          </div>
        ) : null}

        {scopeMode === 'dsp' && selectedEvent?.clientId ? (
          <Button
            type="button"
            variant="outline"
            title={t('daySidebar.openClientCalendar')}
            onClick={() =>
              onOpenClientCalendar?.(
                selectedEvent.clientId,
                selectedEvent.occurrenceDate
              )
            }
            parentClassName="mt-3"
            className="w-full"
          />
        ) : null}
      </div>

      {showNewScheduleButton ? (
        <SidebarNewScheduleButton onCreateSchedule={onCreateSchedule} />
      ) : null}
    </aside>
  );
}
