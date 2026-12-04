import { useEffect, useMemo, useState } from 'react';

import { useConfiguredDspAvailabilityIds } from '@api/dspAvailability';
import { useGetClientById, useGetPatientList } from '@api/patient';
import { useCreateShiftSchedule } from '@api/shiftSchedule';
import { type CaregiverPatientRow } from '@features/admin/Clients/mapCaregiverPatientsToChipItems';
import Button from '@lib/Common/Button';
import ComingSoonModal from '@lib/Common/ComingSoonModal';
import Modal from '@lib/Common/Modal';
import Select, { type OptionTypeGlobal } from '@lib/Common/Select';
import TextArea from '@lib/Common/Textarea';
import { TimeSelect } from '@lib/Common/TimeSelect';
import { addMonths, format } from 'date-fns';
import { useTranslation } from 'react-i18next';

import { handleAxiosError, showToast } from '@/helper';

import { showCreateScheduleFeedback } from '../utils/createScheduleFeedback';
import { SCHEDULE_SHIFT_CREATE_ENABLED } from '../utils/scheduleCreateGate';
import {
  buildSubmitTimes,
  isOvernightTimeWindow,
  isZeroLengthTimeWindow
} from '../utils/scheduleFormHelpers';

import DspSlotPicker from './DspSlotPicker';
import RecurrenceBuilder from './RecurrenceBuilder';

import type { IPatient } from '@api/types/patient.dto';
import type {
  CreateShiftSchedulePayload,
  ScheduleSlotPayload,
  ShiftScheduleRecurrence
} from '@api/types/shiftSchedule.dto';

type Props = {
  open: boolean;
  onClose: () => void;
  initialClientId?: string;
  lockClient?: boolean;
  clientLabel?: string;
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

export default function ScheduleFormDrawer({
  open,
  onClose,
  initialClientId = '',
  lockClient = false,
  clientLabel
}: Props) {
  const { t } = useTranslation('shiftScheduling');
  const [clientId, setClientId] = useState('');
  const [slots, setSlots] = useState<ScheduleSlotPayload[]>([]);
  const [startTime, setStartTime] = useState('08:00');
  const [endTime, setEndTime] = useState('16:00');
  const [recurrence, setRecurrence] = useState(defaultRecurrence);
  const [notes, setNotes] = useState('');

  const { data: patients, isLoading: patientsLoading } = useGetPatientList({
    limit: 1000,
    optionsOnly: true
  });

  const clientList = (patients as IPatient[] | undefined) ?? [];

  const clientOptions = useMemo<OptionTypeGlobal[]>(
    () =>
      clientList
        .filter((p) => p.id)
        .map((p) => ({
          value: p.id,
          label: `${p.firstName} ${p.lastName}`.trim()
        })),
    [clientList]
  );

  const { data: clientRes, isLoading: clientLoading } = useGetClientById(
    clientId,
    Boolean(clientId)
  );
  const client =
    (clientRes as { data?: Record<string, unknown> } | undefined)?.data ??
    clientRes;

  const allowTwoToOne = Boolean(
    (client as { allowTwoToOneCare?: boolean; allow_two_to_one_care?: boolean })
      ?.allowTwoToOneCare ??
    (client as { allow_two_to_one_care?: boolean })?.allow_two_to_one_care
  );

  const slotDspId = (order: 1 | 2) =>
    slots.find((s) => s.slotOrder === order)?.dspId?.trim() ?? '';

  const { data: configuredDspIds = [] } = useConfiguredDspAvailabilityIds(open);

  const dspOptions = useMemo(() => {
    const cps =
      (
        client as {
          caregiverPatients?: (CaregiverPatientRow & { userId?: string })[];
        }
      )?.caregiverPatients ?? [];
    const configuredSet = new Set(configuredDspIds);
    return cps
      .map((row) => {
        const u = row.dsp ?? row.caregiver;
        const id = row.userId ?? u?.id ?? '';
        const label = `${u?.firstName ?? ''} ${u?.lastName ?? ''}`.trim();
        if (!id) return null;
        if (configuredSet.size > 0 && !configuredSet.has(id)) return null;
        return { id, label: label || id };
      })
      .filter((row): row is { id: string; label: string } => row != null);
  }, [client, configuredDspIds]);

  useEffect(() => {
    if (open && initialClientId) {
      setClientId(initialClientId);
    }
  }, [open, initialClientId]);

  useEffect(() => {
    if (!clientId) {
      setSlots([]);
      return;
    }
    if (!allowTwoToOne) {
      setSlots((prev) => prev.filter((s) => s.slotOrder === 1));
    }
  }, [clientId, allowTwoToOne]);

  const createMutation = useCreateShiftSchedule();
  const [comingSoonOpen, setComingSoonOpen] = useState(false);

  const resetForm = () => {
    if (!lockClient) {
      setClientId('');
    }
    setSlots([]);
    setNotes('');
    setStartTime('08:00');
    setEndTime('16:00');
    setRecurrence(defaultRecurrence());
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!SCHEDULE_SHIFT_CREATE_ENABLED) {
      setComingSoonOpen(true);
      return;
    }

    if (!clientId) {
      showToast(t('drawer.toastSelectClient'), 'ERROR');
      return;
    }
    if (allowTwoToOne) {
      if (!slotDspId(1) || !slotDspId(2)) {
        showToast(t('drawer.toastSelectBothDsps'), 'ERROR');
        return;
      }
      if (slotDspId(1) === slotDspId(2)) {
        showToast(t('drawer.toastDspsDifferent'), 'ERROR');
        return;
      }
    } else if (!slotDspId(1)) {
      showToast(t('drawer.toastSelectDsp'), 'ERROR');
      return;
    }

    const payloadSlots: ScheduleSlotPayload[] = allowTwoToOne
      ? [
          { slotOrder: 1, dspId: slotDspId(1) },
          { slotOrder: 2, dspId: slotDspId(2) }
        ]
      : [{ slotOrder: 1, dspId: slotDspId(1) }];
    const { startTime: normalizedStart, endTime: normalizedEnd } =
      buildSubmitTimes(startTime, endTime);
    if (isZeroLengthTimeWindow(normalizedStart, normalizedEnd)) {
      showToast(t('drawer.toastSameStartEnd'), 'ERROR');
      return;
    }
    const payload: CreateShiftSchedulePayload = {
      clientId,
      slots: payloadSlots,
      startTime: normalizedStart,
      endTime: normalizedEnd,
      recurrence,
      notes: notes.trim() || undefined
    };

    try {
      const result = await createMutation.mutateAsync(payload);
      showCreateScheduleFeedback(
        result.data as Parameters<typeof showCreateScheduleFeedback>[0]
      );

      resetForm();
      onClose();
    } catch (error) {
      handleAxiosError(error);
    }
  };

  return (
    <Modal
      isOpen={open}
      onClose={onClose}
      title={t('drawer.title')}
      width="md"
      contentClassName="!p-0"
    >
      <form onSubmit={handleSubmit} className="flex flex-col">
        <div className="space-y-4 p-4 sm:p-5">
          <div>
            <label className="mb-2 block text-sm font-medium text-muted-foreground">
              {t('drawer.client')}
            </label>
            {lockClient ? (
              <p className="rounded-md border border-border bg-muted/30 px-3 py-2 text-sm font-medium text-foreground">
                {clientLabel ??
                  clientOptions.find((opt) => opt.value === clientId)?.label ??
                  t('drawer.selectedClient')}
              </p>
            ) : (
              <Select
                options={clientOptions}
                value={
                  clientOptions.find((opt) => opt.value === clientId) ?? null
                }
                onChange={(val) => {
                  const option = val as OptionTypeGlobal | null;
                  setClientId(option?.value ?? '');
                  setSlots([]);
                }}
                placeholder={
                  patientsLoading
                    ? t('drawer.loadingClients')
                    : t('drawer.selectClient')
                }
                isLoading={patientsLoading}
                isClearable
                parentClassName="!gap-0 w-full"
                portalRootId={true}
              />
            )}
          </div>

          <div>
            <label className="mb-2 block text-sm font-medium text-muted-foreground">
              {allowTwoToOne
                ? t('drawer.assignedDsps')
                : t('drawer.assignedDsp')}
            </label>
            {!clientId ? (
              <p className="rounded-md border border-dashed border-border px-3 py-2 text-sm text-muted-foreground">
                {t('drawer.selectClientHint')}
              </p>
            ) : clientLoading ? (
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
                />
              </>
            )}
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <TimeSelect
              label={t('drawer.startTime')}
              value={startTime}
              onChange={setStartTime}
              isISOString={false}
              parentClassName="w-full"
            />
            <TimeSelect
              label={t('drawer.endTime')}
              value={endTime}
              onChange={setEndTime}
              isISOString={false}
              parentClassName="w-full"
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

          <RecurrenceBuilder value={recurrence} onChange={setRecurrence} />

          <TextArea
            label={t('drawer.notes')}
            placeholder={t('drawer.notesPlaceholder')}
            rows={2}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
          />
        </div>

        <div className="flex justify-end items-center gap-3 border-t border-border p-4 sm:p-5">
          <Button
            type="button"
            variant="outline"
            title={t('drawer.cancel')}
            onClick={onClose}
            className="rounded-10px"
          />
          <Button
            type="submit"
            variant="filled"
            title={t('drawer.createSchedule')}
            isDisabled={createMutation.isPending}
            isLoading={createMutation.isPending}
            className="rounded-10px"
          />
        </div>
      </form>
      <ComingSoonModal
        isOpen={comingSoonOpen}
        onClose={() => setComingSoonOpen(false)}
        title={t('comingSoon.title')}
        message={t('comingSoon.message')}
        parentClassName="z-[110]"
      />
    </Modal>
  );
}
