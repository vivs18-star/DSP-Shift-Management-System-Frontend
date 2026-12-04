import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState
} from 'react';

import { useLocalVisits } from '@api/newShift';
import { fetchDueReminders, useAcknowledgeReminder } from '@api/reminder';
import {
  DueReminderDTO,
  ReminderOccurrenceType
} from '@api/types/reminder.dto';
import { USER_ROLE } from '@api/types/user.dto';
import { SHIFT_STATUS } from '@constant/index';
import Button from '@lib/Common/Button';
import Modal from '@lib/Common/Modal';
import { currentUser } from '@redux/ducks/user';
import { useAppSelector } from '@redux/hooks';
import { useTranslation } from 'react-i18next';

import { showToast } from '@/helper';
import type { NewShiftSchemaType } from '@/types';

import { resolveClientSummaryFromVisit } from '../MyShift/myShiftHubUtils';

import type { MyShiftVisit } from '../MyShift/myShiftHubTypes';

const uuidPattern =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export const SHIFT_REMINDER_EVENT = 'rivergrand:shift-reminder';

type ShiftReminderEventDetail = {
  visitId: string;
  eventType: ReminderOccurrenceType;
  elapsedHours?: number;
};

const getReminderData = (
  response: DueReminderDTO[] | { data?: DueReminderDTO[] }
) => (Array.isArray(response) ? response : (response.data ?? []));

type ReminderShift = NewShiftSchemaType & { status?: string };

const getShiftId = (shift: ReminderShift) =>
  shift.id && uuidPattern.test(String(shift.id)) ? String(shift.id) : null;

const isRunningShift = (shift: ReminderShift) => {
  const shiftId = getShiftId(shift);
  return (
    Boolean(shiftId) &&
    Boolean(shift.startedAt) &&
    !shift.endedAt &&
    shift.status === SHIFT_STATUS.RUNNING
  );
};

const GlobalShiftReminderProvider = ({
  children
}: {
  children: React.ReactNode;
}) => {
  const { t } = useTranslation('dsp');
  const authUser = useAppSelector(currentUser);
  const isDsp = authUser?.role?.slug === USER_ROLE.DSP;
  const { data: localVisits = [], refetch } = useLocalVisits();
  const { mutateAsync: acknowledgeReminder } = useAcknowledgeReminder();
  const [reminderQueue, setReminderQueue] = useState<DueReminderDTO[]>([]);
  const [isReminderConfirming, setIsReminderConfirming] = useState(false);
  const dismissedOptionalReminderKeysRef = useRef<Set<string>>(new Set());
  const completedOccurrenceKeysRef = useRef<Set<string>>(new Set());

  // A DSP with Allow 1 to 2 Care can have two open client shifts; each keeps
  // its own interval reminders.
  const runningShifts = useMemo(
    () =>
      isDsp && Array.isArray(localVisits)
        ? localVisits.filter(isRunningShift)
        : [],
    [isDsp, localVisits]
  );

  const enqueueReminders = useCallback((reminders: DueReminderDTO[]) => {
    const dueReminders = reminders.filter((reminder) => {
      if (reminder.isRequired) return true;
      return !dismissedOptionalReminderKeysRef.current.has(
        `${reminder.assignmentId}:${reminder.occurrenceKey}`
      );
    });

    if (dueReminders.length === 0) return;

    setReminderQueue((current) => {
      const existing = new Set(
        current.map(
          (reminder) => `${reminder.assignmentId}:${reminder.occurrenceKey}`
        )
      );
      return [
        ...current,
        ...dueReminders.filter(
          (reminder) =>
            !existing.has(`${reminder.assignmentId}:${reminder.occurrenceKey}`)
        )
      ];
    });
  }, []);

  const fetchAndShowReminders = useCallback(
    async (
      visitId: string,
      eventType: ReminderOccurrenceType,
      elapsedHours?: number
    ) => {
      if (!navigator.onLine) return;
      const occurrenceKey =
        eventType === 'INTERVAL'
          ? `${visitId}:INTERVAL:${elapsedHours ?? ''}`
          : `${visitId}:${eventType}`;

      if (completedOccurrenceKeysRef.current.has(occurrenceKey)) return;
      completedOccurrenceKeysRef.current.add(occurrenceKey);

      try {
        const response = await fetchDueReminders({
          visitId,
          eventType,
          elapsedHours
        });
        enqueueReminders(getReminderData(response));
      } catch {
        completedOccurrenceKeysRef.current.delete(occurrenceKey);
        showToast(t('reminders.loadFailed'), 'ERROR');
      }
    },
    [enqueueReminders]
  );

  useEffect(() => {
    if (!isDsp) return;

    const handleReminderEvent = (event: Event) => {
      const { visitId, eventType, elapsedHours } = (
        event as CustomEvent<ShiftReminderEventDetail>
      ).detail;
      if (!visitId || !uuidPattern.test(visitId)) return;
      void fetchAndShowReminders(visitId, eventType, elapsedHours);
    };

    window.addEventListener(SHIFT_REMINDER_EVENT, handleReminderEvent);
    return () =>
      window.removeEventListener(SHIFT_REMINDER_EVENT, handleReminderEvent);
  }, [fetchAndShowReminders, isDsp]);

  useEffect(() => {
    if (!isDsp) return;
    const intervalId = window.setInterval(() => {
      void refetch();
    }, 60_000);
    return () => window.clearInterval(intervalId);
  }, [isDsp, refetch]);

  useEffect(() => {
    if (!isDsp || runningShifts.length === 0) return;

    const checkIntervalReminders = () => {
      for (const shift of runningShifts) {
        const visitId = getShiftId(shift);
        if (!visitId) continue;
        const elapsedHours = Math.floor(
          (Date.now() - new Date(shift.startedAt).getTime()) / 3_600_000
        );

        if (
          elapsedHours < 1 ||
          elapsedHours > 12 ||
          completedOccurrenceKeysRef.current.has(
            `${visitId}:INTERVAL:${elapsedHours}`
          )
        ) {
          continue;
        }

        void fetchAndShowReminders(visitId, 'INTERVAL', elapsedHours);
      }
    };

    checkIntervalReminders();
    const intervalId = window.setInterval(checkIntervalReminders, 60_000);
    return () => window.clearInterval(intervalId);
  }, [fetchAndShowReminders, isDsp, runningShifts]);

  const handleCurrentReminderAction = async () => {
    const currentReminder = reminderQueue[0];
    if (!currentReminder) return;

    if (!currentReminder.isRequired) {
      dismissedOptionalReminderKeysRef.current.add(
        `${currentReminder.assignmentId}:${currentReminder.occurrenceKey}`
      );
      setReminderQueue((current) => current.slice(1));
      return;
    }

    setIsReminderConfirming(true);
    try {
      const reminderVisitId = currentReminder.occurrenceKey.split(':')[0];
      await acknowledgeReminder({
        assignmentId: currentReminder.assignmentId,
        visitId: reminderVisitId,
        occurrenceType: currentReminder.occurrenceType,
        occurrenceKey: currentReminder.occurrenceKey
      });
      setReminderQueue((current) => current.slice(1));
    } catch {
      showToast(t('reminders.confirmFailed'), 'ERROR');
    } finally {
      setIsReminderConfirming(false);
    }
  };

  const currentReminder = reminderQueue[0];
  const reminderClientName = useMemo(() => {
    if (!currentReminder || runningShifts.length < 2) return null;
    const visitId = currentReminder.occurrenceKey.split(':')[0];
    const shift = runningShifts.find((row) => getShiftId(row) === visitId);
    const client = shift
      ? resolveClientSummaryFromVisit(shift as unknown as MyShiftVisit)
      : null;
    return client ? `${client.firstName} ${client.lastName}`.trim() : null;
  }, [currentReminder, runningShifts]);

  return (
    <>
      {children}
      <Modal
        isOpen={Boolean(currentReminder)}
        onClose={() => undefined}
        hideCloseButton
        title={currentReminder?.title ?? t('reminders.title')}
        width="sm"
        footer={
          <div className="flex w-full justify-end">
            <Button
              type="button"
              variant="filled"
              title={
                currentReminder?.isRequired
                  ? t('reminders.confirm')
                  : t('reminders.dismiss')
              }
              isLoading={isReminderConfirming}
              isDisabled={isReminderConfirming}
              onClick={() => void handleCurrentReminderAction()}
              className="rounded-10px! min-w-32"
            />
          </div>
        }
      >
        <div className="flex flex-col gap-3">
          {reminderClientName ? (
            <p className="text-sm font-semibold text-foreground">
              {t('reminders.forClient', {
                name: reminderClientName,
                defaultValue: 'For {{name}}'
              })}
            </p>
          ) : null}
          {currentReminder?.isRequired ? (
            <span className="w-max rounded-full bg-primary/10 px-2.5 py-1 text-xs font-semibold text-primary">
              {t('reminders.required')}
            </span>
          ) : (
            <span className="w-max rounded-full bg-muted px-2.5 py-1 text-xs font-semibold text-muted-foreground">
              {t('reminders.optional')}
            </span>
          )}
          <p className="whitespace-pre-wrap text-sm leading-6 text-muted-foreground">
            {currentReminder?.body}
          </p>
        </div>
      </Modal>
    </>
  );
};

export default GlobalShiftReminderProvider;
