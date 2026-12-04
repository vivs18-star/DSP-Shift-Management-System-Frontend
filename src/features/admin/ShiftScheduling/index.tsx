import { useMemo, useState } from 'react';

import { useGetClientById } from '@api/patient';
import { useShiftScheduleCalendar } from '@api/shiftSchedule';
import { ROUTES } from '@constant/routesPath';
import Button from '@lib/Common/Button';
import Icon from '@lib/Common/Icon';
import {
  addDays,
  addMonths,
  endOfMonth,
  endOfWeek,
  format,
  startOfMonth,
  startOfWeek,
  subDays,
  subMonths
} from 'date-fns';
import { useTranslation } from 'react-i18next';
import { useNavigate, useParams } from 'react-router-dom';

import { showToast } from '@/helper';

import CalendarToolbar from './components/CalendarToolbar';
import DailyShiftsModal from './components/DailyShiftsModal';
import ScheduleCalendar from './components/ScheduleCalendar';
import ScheduleFormPanel, {
  type ShiftEditContext
} from './components/ScheduleFormPanel';
import ShiftDetailsModal from './components/ShiftDetailsModal';
import {
  isPastDate,
  PAST_SHIFT_EDIT_MESSAGE,
  normalizeOccurrenceDateKey
} from './utils/dateHelpers';
import { shiftSchedulingTokens } from './utils/shiftSchedulingTokens';

import type {
  CalendarEventDTO,
  CalendarViewMode
} from '@api/types/shiftSchedule.dto';

export default function ClientShiftScheduling() {
  const { t } = useTranslation('shiftScheduling');
  const { clientId = '' } = useParams();
  const navigate = useNavigate();

  const [calendarViewMode, setCalendarViewMode] =
    useState<CalendarViewMode>('month');
  const [cursorDate, setCursorDate] = useState(() => new Date());
  const [selectedDate, setSelectedDate] = useState<Date | null>(null);
  const [selectedEvent, setSelectedEvent] = useState<CalendarEventDTO | null>(
    null
  );
  const [detailsModalOpen, setDetailsModalOpen] = useState(false);
  const [dailyShiftsModalOpen, setDailyShiftsModalOpen] = useState(false);
  const [dailyShifts, setDailyShifts] = useState<CalendarEventDTO[]>([]);
  const [editingContext, setEditingContext] = useState<ShiftEditContext | null>(
    null
  );

  const { data: clientRes } = useGetClientById(clientId, Boolean(clientId));
  const client =
    (clientRes as { data?: Record<string, unknown> } | undefined)?.data ??
    clientRes;
  const clientName = client
    ? `${(client as { firstName?: string }).firstName ?? ''} ${(client as { lastName?: string }).lastName ?? ''}`.trim()
    : '';

  const calendarRange = useMemo(() => {
    if (calendarViewMode === 'week') {
      return {
        start: format(startOfWeek(cursorDate), 'yyyy-MM-dd'),
        end: format(endOfWeek(cursorDate), 'yyyy-MM-dd')
      };
    }
    return {
      start: format(startOfMonth(cursorDate), 'yyyy-MM-dd'),
      end: format(endOfMonth(cursorDate), 'yyyy-MM-dd')
    };
  }, [calendarViewMode, cursorDate]);

  const { data: events = [], isLoading } = useShiftScheduleCalendar({
    start: calendarRange.start,
    end: calendarRange.end,
    clientId
  });

  const handleSelectDate = (date: Date, isCardClick = false) => {
    setSelectedDate(date);
    if (!isCardClick) {
      const key = format(date, 'yyyy-MM-dd');
      const dayEvents = events.filter(
        (event) => normalizeOccurrenceDateKey(event.occurrenceDate) === key
      );
      if (dayEvents.length >= 2) {
        setDailyShifts(dayEvents);
        setDailyShiftsModalOpen(true);
      }
    }
  };

  const handleSelectEvent = (event: CalendarEventDTO) => {
    setSelectedEvent(event);
    setDetailsModalOpen(true);
  };

  const handleEditShift = (event: CalendarEventDTO) => {
    if (!event.scheduleId) return;
    if (isPastDate(new Date(`${event.occurrenceDate}T12:00:00`))) {
      showToast(PAST_SHIFT_EDIT_MESSAGE, 'ERROR');
      return;
    }
    setEditingContext({
      scheduleId: event.scheduleId,
      occurrenceDate: event.occurrenceDate,
      event
    });
    setSelectedEvent(event);
  };

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-3 overflow-hidden">
      <div className="flex shrink-0 flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="flex items-start gap-3">
          <Icon
            name="backarrow"
            onClick={() => navigate(ROUTES.ADMIN_CLIENT_MANAGEMENT.path)}
            className="mt-1 cursor-pointer"
          />
          <div>
            <h1 className="text-xl font-semibold text-foreground">
              {t('title')}
            </h1>
            <p className="text-sm text-muted-foreground">
              {t('subtitle', {
                clientName: clientName || t('subtitleFallback')
              })}
            </p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant="outline"
            title={t('backToClients')}
            onClick={() => navigate(ROUTES.ADMIN_CLIENT_MANAGEMENT.path)}
          />
        </div>
      </div>

      <CalendarToolbar
        cursorDate={cursorDate}
        viewMode={calendarViewMode}
        contextLabel={clientName || undefined}
        onViewModeChange={setCalendarViewMode}
        onCursorDateChange={setCursorDate}
        onToday={() => {
          const t = new Date();
          setCursorDate(t);
          setSelectedDate(t);
        }}
        onPrev={() =>
          setCursorDate((d) =>
            calendarViewMode === 'week' ? subDays(d, 7) : subMonths(d, 1)
          )
        }
        onNext={() =>
          setCursorDate((d) =>
            calendarViewMode === 'week' ? addDays(d, 7) : addMonths(d, 1)
          )
        }
      />

      <div className={shiftSchedulingTokens.mainGrid}>
        <div className={shiftSchedulingTokens.calendarColumn}>
          {isLoading ? (
            <div className="flex h-full items-center justify-center rounded-xl border border-border bg-card">
              <p className="text-sm text-muted-foreground">
                {t('loadingCalendar')}
              </p>
            </div>
          ) : (
            <ScheduleCalendar
              cursorDate={cursorDate}
              viewMode={calendarViewMode}
              displayMode="client"
              events={events}
              selectedDate={selectedDate}
              onSelectDate={handleSelectDate}
              onSelectEvent={handleSelectEvent}
            />
          )}
        </div>

        <ScheduleFormPanel
          clientId={clientId}
          clientName={clientName}
          editContext={editingContext}
          onCancelEdit={() => setEditingContext(null)}
        />
      </div>

      <ShiftDetailsModal
        open={detailsModalOpen}
        event={selectedEvent}
        onClose={() => setDetailsModalOpen(false)}
        onCancelled={() => {
          setSelectedEvent(null);
        }}
        onEditShift={handleEditShift}
      />

      <DailyShiftsModal
        open={dailyShiftsModalOpen}
        date={selectedDate}
        shifts={dailyShifts}
        displayMode="client"
        onClose={() => setDailyShiftsModalOpen(false)}
        onSelectEvent={handleSelectEvent}
      />
    </div>
  );
}
