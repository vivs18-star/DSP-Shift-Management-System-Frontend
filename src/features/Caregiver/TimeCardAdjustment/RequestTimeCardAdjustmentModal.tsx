import { useEffect, useMemo, useState } from 'react';

import { useGetVisitById } from '@api/newShift';
import { useVisitCarePlanSnapshot } from '@api/shiftCarePlan';
import {
  useCreateTimeCardAdjustment,
  useGetEligibleShiftsForAdjustment
} from '@api/timeCardAdjustment';
import { ShiftCarePlanChecklist } from '@features/Caregiver/NewShift/components/ShiftCarePlanChecklist';
import {
  END_TIME_CHANGE_REASONS,
  START_TIME_CHANGE_REASONS
} from '@features/Caregiver/TimeCardAdjustment/constants';
import { formatDateTime12Hour } from '@helper/dateUtils';
import { CustomDatePicker } from '@lib/Common/CustomDatePicker';
import InputField from '@lib/Common/Input';
import Modal from '@lib/Common/Modal';
import Select from '@lib/Common/Select';
import { SelectFieldSkeleton } from '@lib/Common/Skeleton';
import TextArea from '@lib/Common/Textarea';
import { useTranslation } from 'react-i18next';

import { showToast } from '@/helper';

import type {
  ShiftCarePlanItemDTO,
  ShiftCarePlanItemStatus
} from '@api/types/shiftCarePlan.dto';
import type { TimeCardAdjustmentField } from '@api/types/timeCardAdjustment.dto';

type SelectOption = { label: string; value: string };

type VisitAdjustmentSource = {
  latitude?: number | string | null;
  longitude?: number | string | null;
  gpsAccuracy?: number | string | null;
  notes?: string | null;
  startedAt?: string | null;
  endedAt?: string | null;
};

type Props = {
  isOpen: boolean;
  onClose: () => void;
};

const RequestTimeCardAdjustmentModal = ({ isOpen, onClose }: Props) => {
  const { t } = useTranslation(['dsp', 'common']);
  const { data: eligibleShifts = [], isLoading: isLoadingShifts } =
    useGetEligibleShiftsForAdjustment(isOpen);
  const { mutate: submitRequest, isPending } = useCreateTimeCardAdjustment();

  const [visitId, setVisitId] = useState<SelectOption | null>(null);
  const [fieldToChange, setFieldToChange] = useState<SelectOption | null>(null);
  const [notesValue, setNotesValue] = useState('');
  const [latitude, setLatitude] = useState('');
  const [longitude, setLongitude] = useState('');
  const [gpsAccuracy, setGpsAccuracy] = useState('');
  const [startTimeValue, setStartTimeValue] = useState<Date | string | null>(
    null
  );
  const [endTimeValue, setEndTimeValue] = useState<Date | string | null>(null);
  const [explanation, setExplanation] = useState('');
  const [timeChangeReason, setTimeChangeReason] = useState<SelectOption | null>(
    null
  );
  const [checklistItems, setChecklistItems] = useState<ShiftCarePlanItemDTO[]>(
    []
  );

  const selectedField = fieldToChange?.value as
    | TimeCardAdjustmentField
    | undefined;
  const selectedVisitId = visitId?.value;

  const { data: visitDataRaw } = useGetVisitById(
    { id: selectedVisitId },
    Boolean(selectedVisitId) && isOpen
  );
  const visitData = visitDataRaw as VisitAdjustmentSource | undefined;
  const { data: snapshotData } = useVisitCarePlanSnapshot(
    selectedVisitId,
    Boolean(selectedVisitId) && isOpen && selectedField === 'CARE_CHECKLIST'
  );

  useEffect(() => {
    if (!isOpen) return;
    setVisitId(null);
    setFieldToChange(null);
    setNotesValue('');
    setLatitude('');
    setLongitude('');
    setGpsAccuracy('');
    setStartTimeValue(null);
    setEndTimeValue(null);
    setExplanation('');
    setTimeChangeReason(null);
    setChecklistItems([]);
  }, [isOpen]);

  useEffect(() => {
    if (!selectedVisitId || isLoadingShifts) return;
    const stillEligible = eligibleShifts.some(
      (shift) => shift.id === selectedVisitId
    );
    if (!stillEligible) {
      setVisitId(null);
      setFieldToChange(null);
    }
  }, [eligibleShifts, isLoadingShifts, selectedVisitId]);

  useEffect(() => {
    if (!visitData || !selectedVisitId) return;
    if (selectedField === 'GPS') {
      setLatitude(visitData.latitude != null ? String(visitData.latitude) : '');
      setLongitude(
        visitData.longitude != null ? String(visitData.longitude) : ''
      );
      setGpsAccuracy(
        visitData.gpsAccuracy != null ? String(visitData.gpsAccuracy) : ''
      );
    }
    if (selectedField === 'NOTES') {
      setNotesValue(String(visitData.notes ?? ''));
    }
    if (selectedField === 'START_TIME' && visitData.startedAt) {
      setStartTimeValue(new Date(visitData.startedAt));
    }
    if (selectedField === 'END_TIME' && visitData.endedAt) {
      setEndTimeValue(new Date(visitData.endedAt));
    }
  }, [visitData, selectedField, selectedVisitId]);

  useEffect(() => {
    if (snapshotData?.items?.length) {
      setChecklistItems(snapshotData.items);
    } else {
      setChecklistItems([]);
    }
  }, [snapshotData]);

  const fieldOptions = useMemo(
    () => [
      { label: 'GPS', value: 'GPS' },
      { label: t('timeCard.notes'), value: 'NOTES' },
      { label: t('timeCard.careChecklist'), value: 'CARE_CHECKLIST' },
      { label: t('timeCard.startTime'), value: 'START_TIME' },
      { label: t('timeCard.endTime'), value: 'END_TIME' }
    ],
    [t]
  );

  const shiftOptions = useMemo(
    () =>
      eligibleShifts.map((shift) => ({
        label: `${shift.clientName || t('timeCard.clientFallback')} — ${
          shift.startedAt
            ? formatDateTime12Hour(shift.startedAt)
            : t('timeCard.noStartTime')
        }`,
        value: shift.id
      })),
    [eligibleShifts, t]
  );

  const timeReasonOptions = useMemo(() => {
    const reasons =
      selectedField === 'START_TIME'
        ? START_TIME_CHANGE_REASONS
        : END_TIME_CHANGE_REASONS;
    return reasons.map((reason) => ({ label: reason, value: reason }));
  }, [selectedField]);

  const handleChecklistChange = (
    itemId: string,
    patch: { status: ShiftCarePlanItemStatus; comment?: string }
  ) => {
    setChecklistItems((prev) =>
      prev.map((item) =>
        item.id === itemId
          ? {
              ...item,
              status: patch.status,
              comment: patch.comment ?? item.comment
            }
          : item
      )
    );
  };

  const buildRequestedValue = (): Record<string, unknown> | null => {
    switch (selectedField) {
      case 'GPS': {
        const lat = Number(latitude);
        const lng = Number(longitude);
        if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;
        return {
          latitude: lat,
          longitude: lng,
          ...(gpsAccuracy.trim() ? { gpsAccuracy: Number(gpsAccuracy) } : {})
        };
      }
      case 'NOTES':
        return { notes: notesValue.trim() };
      case 'START_TIME':
        return startTimeValue
          ? { startedAt: new Date(startTimeValue).toISOString() }
          : null;
      case 'END_TIME':
        return endTimeValue
          ? { endedAt: new Date(endTimeValue).toISOString() }
          : null;
      case 'CARE_CHECKLIST':
        return checklistItems.length
          ? {
              items: checklistItems.map((item) => ({
                itemId: item.id,
                status: item.status,
                comment: item.comment ?? ''
              }))
            }
          : null;
      default:
        return null;
    }
  };

  const handleSubmit = () => {
    if (!selectedVisitId || !selectedField) {
      showToast(t('timeCard.errors.selectShiftAndField'), 'ERROR');
      return;
    }

    const requestedValue = buildRequestedValue();
    if (!requestedValue) {
      showToast(t('timeCard.errors.provideValue'), 'ERROR');
      return;
    }

    if (selectedField === 'START_TIME' || selectedField === 'END_TIME') {
      if (!timeChangeReason?.value) {
        showToast(t('timeCard.errors.selectReason'), 'ERROR');
        return;
      }
    } else if (!explanation.trim()) {
      showToast(t('timeCard.errors.provideExplanation'), 'ERROR');
      return;
    }

    submitRequest(
      {
        visitId: selectedVisitId,
        fieldToChange: selectedField,
        requestedValue,
        ...(selectedField === 'START_TIME' || selectedField === 'END_TIME'
          ? { timeChangeReason: timeChangeReason!.value }
          : { explanation: explanation.trim() })
      },
      {
        onSuccess: () => {
          showToast(t('timeCard.submitSuccess'), 'SUCCESS');
          onClose();
        },
        onError: (error: unknown) => {
          const message =
            (error as { response?: { data?: { message?: string } } })?.response
              ?.data?.message ?? t('timeCard.errors.submitFailed');
          showToast(message, 'ERROR');
          setVisitId(null);
          setFieldToChange(null);
        }
      }
    );
  };

  const renderRequestedValueField = () => {
    if (!selectedField) return null;

    switch (selectedField) {
      case 'GPS':
        return (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <InputField
              type="text"
              label={t('timeCard.latitude')}
              value={latitude}
              onChange={(e) => setLatitude(e.target.value)}
              placeholder={t('timeCard.latitudePlaceholder')}
              isDisabled={isPending}
            />
            <InputField
              type="text"
              label={t('timeCard.longitude')}
              value={longitude}
              onChange={(e) => setLongitude(e.target.value)}
              placeholder={t('timeCard.longitudePlaceholder')}
              isDisabled={isPending}
            />
            <div className="sm:col-span-2">
              <InputField
                type="text"
                label={t('timeCard.gpsAccuracy')}
                value={gpsAccuracy}
                onChange={(e) => setGpsAccuracy(e.target.value)}
                placeholder={t('timeCard.optional')}
                isDisabled={isPending}
              />
            </div>
          </div>
        );
      case 'NOTES':
        return (
          <TextArea
            label={t('timeCard.notes')}
            value={notesValue}
            onChange={(e) => setNotesValue(e.target.value)}
            placeholder={t('timeCard.updatedNotesPlaceholder')}
            rows={4}
            isDisabled={isPending}
          />
        );
      case 'START_TIME':
        return (
          <CustomDatePicker
            label={t('timeCard.startTime')}
            selected={startTimeValue}
            onChange={(date) => setStartTimeValue(date)}
            showTimeSelect
            dateFormat="MM/dd/yyyy h:mm aa"
            placeholderText={t('timeCard.selectStartTime')}
            disabled={isPending}
          />
        );
      case 'END_TIME':
        return (
          <CustomDatePicker
            label={t('timeCard.endTime')}
            selected={endTimeValue}
            onChange={(date) => setEndTimeValue(date)}
            showTimeSelect
            dateFormat="MM/dd/yyyy h:mm aa"
            placeholderText={t('timeCard.selectEndTime')}
            disabled={isPending}
          />
        );
      case 'CARE_CHECKLIST':
        return checklistItems.length ? (
          <ShiftCarePlanChecklist
            items={checklistItems}
            onItemChange={handleChecklistChange}
            disabled={isPending}
          />
        ) : (
          <p className="text-sm text-muted-foreground">
            {t('timeCard.noChecklistItems')}
          </p>
        );
      default:
        return null;
    }
  };

  const showTimeReason =
    selectedField === 'START_TIME' || selectedField === 'END_TIME';

  return (
    <Modal
      isOpen={isOpen}
      onClose={() => {
        if (!isPending) onClose();
      }}
      title={t('timeCard.title')}
      width="md"
      hideCloseButton={isPending}
      className="w-[500px] max-w-full"
      parentTitleInnerClassName="flex items-center justify-between"
      titleClassName="text-[18px]! sm:text-[20px]!"
      footer={
        <>
          <div className="grid grid-cols-2 gap-[10px] w-full sm:w-auto sm:flex sm:flex-wrap sm:gap-[15px]">
            <button
              onClick={onClose}
              className={`sm:min-w-[160px] h-[38px] cursor-pointer whitespace-pre px-[14px] text-[12px] sm:text-[14px] text-grey500 font-medium border-[1px] border-mediumDarkBorder rounded-[6px] flex items-center justify-center text-brand200 md:h-[42px] w-full sm:w-auto dark:border-base200 dark:text-dsp-link ${isPending && 'opacity-70 pointer-events-none'}`}
            >
              <span className="inline-block">
                {t('buttons.cancel', { ns: 'common' })}
              </span>
            </button>

            <button
              onClick={handleSubmit}
              className={`sm:min-w-[160px] h-[38px] cursor-pointer whitespace-pre px-[14px] text-[12px] sm:text-[14px] bg-dsp-cta text-on-brand font-medium border-[1px] border-dsp-cta rounded-[6px] flex items-center justify-center md:h-[42px] w-full sm:w-auto ${isLoadingShifts || isPending ? 'opacity-65 pointer-events-none' : ''}`}
            >
              <span className="inline-block">
                {isPending ? t('timeCard.submitting') : t('timeCard.submit')}
              </span>
            </button>
          </div>
        </>
      }
    >
      <div className="flex flex-col gap-5">
        {isPending ? (
          <div className="rounded-14px border border-primary/20 bg-primary/10 px-4 py-3 text-sm text-primary">
            {t('timeCard.submittingBanner')}
          </div>
        ) : null}

        {isLoadingShifts ? (
          <SelectFieldSkeleton />
        ) : (
          <div>
            <label className="text-sm font-medium text-foreground mb-2 block">
              {t('timeCard.selectShiftQuestion')}
            </label>
            <Select
              options={shiftOptions}
              value={visitId}
              onChange={(option) => setVisitId(option as SelectOption | null)}
              placeholder={t('timeCard.selectShift')}
              isClearable
              isDisabled={isPending}
            />
          </div>
        )}

        <div>
          <label className="text-sm font-medium text-foreground mb-2 block">
            {t('timeCard.selectFieldQuestion')}
          </label>
          <Select
            options={fieldOptions}
            value={fieldToChange}
            onChange={(option) =>
              setFieldToChange(option as SelectOption | null)
            }
            placeholder={t('timeCard.selectField')}
            isClearable
            isDisabled={!visitId || isPending}
          />
        </div>

        {selectedField && (
          <div>
            <label className="text-sm font-medium text-foreground mb-2 block">
              {t('timeCard.selectValueQuestion')}
            </label>
            {renderRequestedValueField()}
          </div>
        )}

        {showTimeReason ? (
          <div>
            <label className="text-sm font-medium text-foreground mb-2 block">
              {selectedField === 'START_TIME'
                ? t('timeCard.startTimeReasonQuestion')
                : t('timeCard.endTimeReasonQuestion')}
            </label>
            <Select
              options={timeReasonOptions}
              value={timeChangeReason}
              onChange={(option) =>
                setTimeChangeReason(option as SelectOption | null)
              }
              placeholder={t('timeCard.selectReason')}
              isClearable
              isDisabled={isPending}
            />
          </div>
        ) : (
          selectedField && (
            <div>
              <label className="text-sm font-medium text-foreground mb-2 block">
                {t('timeCard.explanationQuestion')}
              </label>
              <TextArea
                value={explanation}
                onChange={(e) => setExplanation(e.target.value)}
                placeholder={t('timeCard.explainChange')}
                rows={4}
                isDisabled={isPending}
              />
            </div>
          )
        )}
      </div>
    </Modal>
  );
};

export default RequestTimeCardAdjustmentModal;
