import { useEffect, useMemo, useState } from 'react';

import { shiftScheduleQueryKeyMap } from '@api/common/shiftSchedule.queryKey';
import { useGetClientById } from '@api/patient';
import {
  useCreateShiftSchedule,
  useRescheduleShiftOccurrence,
  useShiftScheduleById,
  useUpdateShiftSchedule
} from '@api/shiftSchedule';
import { type CaregiverPatientRow } from '@features/admin/Clients/mapCaregiverPatientsToChipItems';
import Button from '@lib/Common/Button';
import ComingSoonModal from '@lib/Common/ComingSoonModal';
import TextArea from '@lib/Common/Textarea';
import { TimeSelect } from '@lib/Common/TimeSelect';
import { useQueryClient } from '@tanstack/react-query';
import clsx from 'clsx';
import { addMonths, format } from 'date-fns';
import { useTranslation } from 'react-i18next';

import { handleAxiosError, showToast } from '@/helper';

import { showCreateScheduleFeedback } from '../utils/createScheduleFeedback';
import { formatOccurrenceDate, isPastDate } from '../utils/dateHelpers';
import { SCHEDULE_SHIFT_CREATE_ENABLED } from '../utils/scheduleCreateGate';
import {
  buildSubmitTimes,
  isOvernightTimeWindow,
  isZeroLengthTimeWindow,
  normalizeScheduleTime,
  validateScheduleFormInput
} from '../utils/scheduleFormHelpers';
import { shiftSchedulingTokens } from '../utils/shiftSchedulingTokens';

import DspSlotPicker from './DspSlotPicker';
import RecurrenceBuilder from './RecurrenceBuilder';

import type {
  CalendarEventDTO,
  CreateShiftSchedulePayload,
  ScheduleSlotPayload,
  ShiftEditScope,
  ShiftScheduleRecurrence,
  UpdateShiftSchedulePayload
} from '@api/types/shiftSchedule.dto';

export type ShiftEditContext = {
  scheduleId: string;
  occurrenceDate: string;
  event: CalendarEventDTO;
};

type Props = {
  clientId: string;
  clientName?: string;
  editContext?: ShiftEditContext | null;
  onCancelEdit?: () => void;
};

const defaultRecurrence = (): ShiftScheduleRecurrence => {
  const today = new Date();
  const end = addMonths(today, 3);
  const fmt = (d: Date) => format(d, 'yyyy-MM-dd');
  return {
    frequency: 'WEEKLY',
    interval: 1,
    daysOfWeek: [1, 3, 5],
    startDate: fmt(today),
    endDate: fmt(end)
  };
};

const mapEventSlots = (event: CalendarEventDTO): ScheduleSlotPayload[] =>
  [...event.slots]
    .sort((a, b) => a.slotOrder - b.slotOrder)
    .map((slot) => ({
      dspId: slot.dspId,
      slotOrder: (slot.slotOrder === 2 ? 2 : 1) as 1 | 2
    }));

const mapScheduleSlots = (
  slots: { dspId: string; slotOrder: number }[]
): ScheduleSlotPayload[] =>
  [...slots]
    .sort((a, b) => a.slotOrder - b.slotOrder)
    .map((slot) => ({
      dspId: slot.dspId,
      slotOrder: (slot.slotOrder === 2 ? 2 : 1) as 1 | 2
    }));

export default function ScheduleFormPanel({
  clientId,
  clientName,
  editContext = null,
  onCancelEdit
}: Props) {
  const { t } = useTranslation('shiftScheduling');
  const queryClient = useQueryClient();
  const isEditMode = Boolean(editContext);
  const editScheduleId = editContext?.scheduleId ?? null;
  const [comingSoonOpen, setComingSoonOpen] = useState(false);
  const isPastShiftEdit = Boolean(
    editContext?.occurrenceDate &&
    isPastDate(new Date(`${editContext.occurrenceDate}T12:00:00`))
  );
  const [editScope, setEditScope] = useState<ShiftEditScope>('single');
  const [slots, setSlots] = useState<ScheduleSlotPayload[]>([]);
  const [startTime, setStartTime] = useState('08:00');
  const [endTime, setEndTime] = useState('16:00');
  const [recurrence, setRecurrence] = useState(defaultRecurrence);
  const [notes, setNotes] = useState('');

  const { data: clientRes, isLoading: clientLoading } = useGetClientById(
    clientId,
    Boolean(clientId)
  );
  const client =
    (clientRes as { data?: Record<string, unknown> } | undefined)?.data ??
    clientRes;

  const { data: editSchedule, isLoading: editScheduleLoading } =
    useShiftScheduleById(editScheduleId ?? undefined, isEditMode);

  const allowTwoToOne = Boolean(
    (client as { allowTwoToOneCare?: boolean; allow_two_to_one_care?: boolean })
      ?.allowTwoToOneCare ??
    (client as { allow_two_to_one_care?: boolean })?.allow_two_to_one_care
  );

  const slotDspId = (order: 1 | 2) =>
    slots.find((s) => s.slotOrder === order)?.dspId?.trim() ?? '';

  const dspOptions = useMemo(() => {
    const cps =
      (
        client as {
          caregiverPatients?: (CaregiverPatientRow & { userId?: string })[];
        }
      )?.caregiverPatients ?? [];
    return cps
      .map((row) => {
        const u = row.dsp ?? row.caregiver;
        const id = row.userId ?? u?.id ?? '';
        const label = `${u?.firstName ?? ''} ${u?.lastName ?? ''}`.trim();
        if (!id) return null;
        return { id, label: label || id };
      })
      .filter((row): row is { id: string; label: string } => row != null);
  }, [client]);

  const createMutation = useCreateShiftSchedule();
  const updateMutation = useUpdateShiftSchedule();
  const rescheduleMutation = useRescheduleShiftOccurrence();
  const isSubmitting =
    createMutation.isPending ||
    updateMutation.isPending ||
    rescheduleMutation.isPending;

  const resetForm = () => {
    setSlots([]);
    setNotes('');
    setStartTime('08:00');
    setEndTime('16:00');
    setRecurrence(defaultRecurrence());
    setEditScope('single');
  };

  useEffect(() => {
    if (!clientId) {
      setSlots([]);
      return;
    }
    if (!allowTwoToOne) {
      setSlots((prev) => prev.filter((s) => s.slotOrder === 1));
    }
  }, [clientId, allowTwoToOne]);

  useEffect(() => {
    if (!isEditMode) {
      resetForm();
    }
  }, [isEditMode, clientId]);

  useEffect(() => {
    if (!isEditMode || !editContext) return;
    setEditScope('single');
  }, [editContext, isEditMode]);

  useEffect(() => {
    if (!isEditMode || !editContext) return;

    if (editScope === 'single') {
      setStartTime(
        normalizeScheduleTime(
          editContext.event.start ?? editSchedule?.startTime ?? '08:00'
        )
      );
      setEndTime(
        normalizeScheduleTime(
          editContext.event.end ?? editSchedule?.endTime ?? '16:00'
        )
      );
      setSlots(mapEventSlots(editContext.event));
      setNotes(editSchedule?.notes?.trim() ?? '');
      return;
    }

    if (!editSchedule) return;

    setStartTime(normalizeScheduleTime(editSchedule.startTime));
    setEndTime(normalizeScheduleTime(editSchedule.endTime));
    setRecurrence(editSchedule.recurrence);
    setNotes(editSchedule.notes?.trim() ?? '');
    setSlots(mapScheduleSlots(editSchedule.slots ?? []));
  }, [editContext, editSchedule, editScope, isEditMode]);

  const buildPayloadSlots = (): ScheduleSlotPayload[] =>
    allowTwoToOne
      ? [
          { slotOrder: 1, dspId: slotDspId(1) },
          { slotOrder: 2, dspId: slotDspId(2) }
        ]
      : [{ slotOrder: 1, dspId: slotDspId(1) }];

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!clientId) return;

    if (!isEditMode && !SCHEDULE_SHIFT_CREATE_ENABLED) {
      setComingSoonOpen(true);
      return;
    }

    if (isPastShiftEdit) {
      showToast(t('pastShift.editMessage'), 'ERROR');
      return;
    }

    const validationError = validateScheduleFormInput({
      allowTwoToOne,
      primaryDspId: slotDspId(1),
      secondaryDspId: slotDspId(2)
    });

    if (validationError) {
      showToast(validationError, 'ERROR');
      return;
    }

    const payloadSlots = buildPayloadSlots();
    const { startTime: normalizedStart, endTime: normalizedEnd } =
      buildSubmitTimes(startTime, endTime);

    if (isZeroLengthTimeWindow(normalizedStart, normalizedEnd)) {
      showToast(t('drawer.toastSameStartEnd'), 'ERROR');
      return;
    }

    try {
      if (isEditMode && editScheduleId && editContext) {
        if (editScope === 'single') {
          await rescheduleMutation.mutateAsync({
            scheduleId: editScheduleId,
            payload: {
              occurrenceDate: editContext.occurrenceDate,
              slots: payloadSlots,
              startTime: normalizedStart,
              endTime: normalizedEnd,
              notes: notes.trim() || undefined
            }
          });
          showToast(t('toast.shiftUpdated'), 'SUCCESS');
        } else {
          const updatePayload: UpdateShiftSchedulePayload = {
            slots: payloadSlots,
            startTime: normalizedStart,
            endTime: normalizedEnd,
            recurrence,
            notes: notes.trim() || undefined,
            serviceType: editSchedule?.serviceType?.trim() || undefined
          };

          await updateMutation.mutateAsync({
            scheduleId: editScheduleId,
            payload: updatePayload
          });
          showToast(t('toast.scheduleUpdated'), 'SUCCESS');
        }

        onCancelEdit?.();
        resetForm();
      } else {
        const payload: CreateShiftSchedulePayload = {
          clientId,
          slots: payloadSlots,
          startTime: normalizedStart,
          endTime: normalizedEnd,
          recurrence,
          notes: notes.trim() || undefined
        };

        const result = await createMutation.mutateAsync(payload);
        showCreateScheduleFeedback(
          result.data as Parameters<typeof showCreateScheduleFeedback>[0]
        );

        resetForm();
      }

      queryClient.invalidateQueries({
        queryKey: shiftScheduleQueryKeyMap.all()
      });
      await queryClient.refetchQueries({
        queryKey: shiftScheduleQueryKeyMap.all()
      });
    } catch (error) {
      handleAxiosError(error);
    }
  };

  const handleCancelEdit = () => {
    onCancelEdit?.();
    resetForm();
  };

  const editScopeOptions: { value: ShiftEditScope; label: string }[] = [
    { value: 'single', label: t('formPanel.thisShiftOnly') },
    { value: 'series', label: t('formPanel.allShiftsInSeries') }
  ];

  return (
    <aside className={shiftSchedulingTokens.sidebar}>
      <div className={shiftSchedulingTokens.sidebarScroll}>
        <form onSubmit={handleSubmit} className="flex flex-col gap-4">
          <div>
            <h3 className="text-base font-semibold leading-snug text-foreground sm:text-lg">
              {isEditMode ? t('formPanel.editSchedule') : t('drawer.title')}
            </h3>
            {clientName && (
              <p className="mt-0.5 text-sm text-muted-foreground">
                {clientName}
              </p>
            )}
          </div>

          {isEditMode && editContext ? (
            <div className="space-y-3">
              {isPastShiftEdit ? (
                <div className="rounded-lg border border-border bg-muted/20 px-3 py-2 text-sm text-muted-foreground">
                  {t('pastShift.editMessage')}
                </div>
              ) : null}
              <div>
                <p className="mb-2 text-sm font-medium text-muted-foreground">
                  {t('formPanel.editScope')}
                </p>
                <div className="flex flex-wrap gap-2">
                  {editScopeOptions.map((option) => (
                    <button
                      key={option.value}
                      type="button"
                      onClick={() => setEditScope(option.value)}
                      disabled={isPastShiftEdit}
                      className={clsx(
                        'rounded-md border px-3 py-1.5 text-sm font-medium transition-colors',
                        editScope === option.value
                          ? 'border-primary bg-primary text-primary-foreground'
                          : 'border-border bg-background text-foreground hover:bg-muted/60',
                        isPastShiftEdit && 'cursor-not-allowed opacity-60'
                      )}
                    >
                      {option.label}
                    </button>
                  ))}
                </div>
              </div>

              {editScope === 'single' ? (
                <div className="rounded-lg border border-border bg-muted/20 px-3 py-2">
                  <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                    {t('formPanel.shiftDate')}
                  </p>
                  <p className="mt-1 text-sm font-semibold text-foreground">
                    {formatOccurrenceDate(editContext.occurrenceDate)}
                  </p>
                </div>
              ) : (
                <p className="text-xs text-muted-foreground">
                  {t('formPanel.seriesChangesHint')}
                </p>
              )}
            </div>
          ) : null}

          {isEditMode && editScheduleLoading ? (
            <p className="text-sm text-muted-foreground">
              {t('formPanel.loadingScheduleDetails')}
            </p>
          ) : null}

          <div>
            <label className="mb-2 block text-sm font-medium text-muted-foreground">
              {allowTwoToOne
                ? t('drawer.assignedDsps')
                : t('drawer.assignedDsp')}
            </label>
            {clientLoading ? (
              <p className="text-sm text-muted-foreground">
                {t('drawer.loadingDsps')}
              </p>
            ) : dspOptions.length === 0 ? (
              <p className="rounded-md border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-sm text-amber-700 dark:text-amber-300">
                {t('drawer.noDsps')}
              </p>
            ) : (
              <>
                <p className="mb-2 text-xs text-muted-foreground">
                  {allowTwoToOne
                    ? t('drawer.twoToOneHint')
                    : t('drawer.singleDspHint')}
                </p>
                <DspSlotPicker
                  allowTwoToOne={allowTwoToOne}
                  options={dspOptions}
                  slots={slots}
                  onChange={setSlots}
                  isDisabled={isPastShiftEdit}
                />
              </>
            )}
          </div>

          <div className="grid grid-cols-2 gap-4">
            <TimeSelect
              label={t('drawer.startTime')}
              value={startTime}
              onChange={setStartTime}
              isISOString={false}
              parentClassName="w-full"
              isDisabled={isPastShiftEdit}
            />
            <TimeSelect
              label={t('drawer.endTime')}
              value={endTime}
              onChange={setEndTime}
              isISOString={false}
              parentClassName="w-full"
              isDisabled={isPastShiftEdit}
            />
          </div>
          {isOvernightTimeWindow(startTime, endTime) ? (
            <p
              className="-mt-2 text-xs text-muted-foreground"
              data-testid="schedule-ends-next-day"
            >
              {t('drawer.endsNextDay')}
            </p>
          ) : null}

          {!isEditMode || editScope === 'series' ? (
            <RecurrenceBuilder value={recurrence} onChange={setRecurrence} />
          ) : null}

          <TextArea
            label={t('drawer.notes')}
            placeholder={t('drawer.notesPlaceholder')}
            rows={2}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            isDisabled={isPastShiftEdit}
          />

          <div className="flex flex-col gap-2">
            {!isPastShiftEdit ? (
              <Button
                type="submit"
                variant="filled"
                title={
                  isEditMode
                    ? t('formPanel.saveChanges')
                    : t('drawer.createSchedule')
                }
                isDisabled={isSubmitting || (isEditMode && editScheduleLoading)}
                isLoading={isSubmitting}
                className="w-full"
              />
            ) : null}
            {isEditMode ? (
              <Button
                type="button"
                variant="outline"
                title={t('formPanel.cancelEdit')}
                onClick={handleCancelEdit}
                isDisabled={isSubmitting}
                className="w-full"
              />
            ) : null}
          </div>
        </form>
      </div>

      <ComingSoonModal
        isOpen={comingSoonOpen}
        onClose={() => setComingSoonOpen(false)}
        title={t('comingSoon.title')}
        message={t('comingSoon.message')}
      />
    </aside>
  );
}
