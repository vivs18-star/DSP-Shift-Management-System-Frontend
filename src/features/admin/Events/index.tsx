import { useMemo, useState } from 'react';

import { useEventsCalendar } from '@api/events';
import { USER_ROLE } from '@api/types/user.dto';
import CalendarToolbar from '@features/admin/ShiftScheduling/components/CalendarToolbar';
import { shiftSchedulingTokens as tokens } from '@features/admin/ShiftScheduling/utils/shiftSchedulingTokens';
import Button from '@lib/Common/Button';
import Icon from '@lib/Common/Icon';
import { currentUser } from '@redux/ducks/user';
import {
  addDays,
  addMonths,
  endOfMonth,
  endOfDay,
  endOfWeek,
  startOfDay,
  startOfMonth,
  startOfWeek,
  subDays,
  subMonths
} from 'date-fns';
import { useTranslation } from 'react-i18next';
import { useSelector } from 'react-redux';

import CalendarSubscriptionModal from './components/CalendarSubscriptionModal';
import EventFormPanel from './components/EventFormPanel';
import EventsCalendar from './components/EventsCalendar';

import type {
  CalendarEventItemDTO,
  CalendarViewMode
} from '@api/types/events.dto';

export default function EventsPageFeature() {
  const { t } = useTranslation('events');
  const user = useSelector(currentUser);
  const roleSlug = user?.role?.slug as string | undefined;
  const isAdmin =
    roleSlug === USER_ROLE.ADMIN || roleSlug === USER_ROLE.SUPERADMIN;
  const currentUserId = user?.id || '';

  const [calendarViewMode, setCalendarViewMode] =
    useState<CalendarViewMode>('month');
  const [cursorDate, setCursorDate] = useState(() => new Date());
  const [selectedDate, setSelectedDate] = useState<Date | null>(new Date());
  const [showForm, setShowForm] = useState(false);
  const [editingEventId, setEditingEventId] = useState<string | null>(null);
  const [editingCreatedBy, setEditingCreatedBy] = useState<string | null>(null);
  const [showSync, setShowSync] = useState(false);

  const calendarRange = useMemo(() => {
    if (calendarViewMode === 'week') {
      return {
        start: startOfDay(startOfWeek(cursorDate)).toISOString(),
        end: endOfDay(endOfWeek(cursorDate)).toISOString()
      };
    }
    if (calendarViewMode === 'list') {
      return {
        start: startOfDay(startOfMonth(cursorDate)).toISOString(),
        end: endOfDay(endOfMonth(cursorDate)).toISOString()
      };
    }
    return {
      start: startOfDay(startOfMonth(cursorDate)).toISOString(),
      end: endOfDay(endOfMonth(cursorDate)).toISOString()
    };
  }, [calendarViewMode, cursorDate]);

  const { data: events = [], refetch } = useEventsCalendar({
    start: calendarRange.start,
    end: calendarRange.end
  });

  const handleSelectEvent = (event: CalendarEventItemDTO) => {
    setEditingEventId(event.id);
    setEditingCreatedBy(event.createdBy);
    setSelectedDate(new Date(event.startsAt));
    setShowForm(true);
  };

  return (
    <div className={tokens.pageShell}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="hidden text-xl font-semibold text-foreground md:block">
          {t('title')}
        </h1>
        <div className="flex flex-wrap gap-2">
          <Button
            type="button"
            variant="outline"
            title={t('syncButton')}
            onClick={() => setShowSync(true)}
            className="h-12 rounded-xl px-6! whitespace-nowrap"
          />
          <Button
            type="button"
            variant="filled"
            title={t('createEvent')}
            icon={<Icon name="plus" className="w-4 h-4" />}
            isIconFirst
            onClick={() => {
              setEditingEventId(null);
              setEditingCreatedBy(null);
              setShowForm(true);
            }}
            className="h-12 rounded-xl px-6! whitespace-nowrap"
          />
        </div>
      </div>

      <CalendarSubscriptionModal
        isOpen={showSync}
        onClose={() => setShowSync(false)}
      />

      <CalendarToolbar
        cursorDate={cursorDate}
        viewMode={calendarViewMode}
        onViewModeChange={setCalendarViewMode}
        onCursorDateChange={setCursorDate}
        onToday={() => setCursorDate(new Date())}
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

      <div className="grid min-h-0 flex-1 gap-4 overflow-hidden">
        <div className={tokens.calendarColumn}>
          <EventsCalendar
            cursorDate={cursorDate}
            viewMode={calendarViewMode}
            events={events}
            selectedDate={selectedDate}
            onSelectDate={(date) => {
              setSelectedDate(date);
              if (!showForm) {
                setEditingEventId(null);
                setEditingCreatedBy(null);
                setShowForm(true);
              }
            }}
            onSelectEvent={handleSelectEvent}
          />
        </div>

        {showForm ? (
          <EventFormPanel
            isAdmin={isAdmin}
            currentUserId={currentUserId}
            selectedDate={selectedDate}
            editingEventId={editingEventId}
            editingCreatedBy={editingCreatedBy}
            onClose={() => {
              setShowForm(false);
              setEditingEventId(null);
              setEditingCreatedBy(null);
            }}
            onSaved={() => {
              void refetch();
            }}
          />
        ) : null}
      </div>
    </div>
  );
}
