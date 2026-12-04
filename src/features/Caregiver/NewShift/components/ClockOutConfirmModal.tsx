import { useCallback, useEffect, useRef, useState } from 'react';

import { MedicationSupportShiftPanel } from '@features/MedicationSupport/MedicationSupportShiftPanel';
import Button from '@lib/Common/Button';
import InputField from '@lib/Common/Input';
import Modal from '@lib/Common/Modal';
import TextArea from '@lib/Common/Textarea';
import {
  SHIFT_SUMMARY_MIN_LENGTH,
  getShiftSummaryLength,
  hasMinimumShiftSummaryLength
} from '@schema/shiftSummaryValidation';
import clsx from 'clsx';
import { useTranslation } from 'react-i18next';

import { getClockOutConfirmValidationFields } from '../shiftSubmitValidationFields';
import { getClockOutRequestedTimeErrorMessage } from '../utils/clockOutTimeChangeValidation';
import { scrollClockOutModalErrorIntoView } from '../utils/scrollClockOutModalError';

import RequestClockOutTimeChangeFields, {
  type ClockOutTimeChangeRequestErrors,
  type ClockOutTimeChangeRequestState
} from './RequestClockOutTimeChangeFields';
import ShiftAcknowledgement from './ShiftAcknowledgement';
import VoiceTextField from './VoiceTextField';

import type { NewShiftFormSchemaType } from '@schema/shiftSchema.i18n';
import type { UseFormReturn } from 'react-hook-form';

type ClockOutConfirmModalProps = {
  isOpen: boolean;
  mileageAllowed?: boolean;
  remainingMiles?: number | null;
  medicationSupportRequired?: boolean;
  clientId?: string;
  clockInAt?: Date | string | null;
  totalShiftSeconds?: number;
  timeChangeRequest: ClockOutTimeChangeRequestState;
  onTimeChangeRequestChange: (next: ClockOutTimeChangeRequestState) => void;
  methods: UseFormReturn<NewShiftFormSchemaType>;
  requireAdminReason?: boolean;
  isSubmitting: boolean;
  onClose: () => void;
  onConfirm: () => void | Promise<void>;
  onSignatureChange: (signature: string) => void;
  onNotesTooShort?: () => void;
};

const ClockOutConfirmModal = ({
  isOpen,
  mileageAllowed = false,
  remainingMiles = null,
  medicationSupportRequired = false,
  clientId,
  clockInAt = null,
  totalShiftSeconds = 0,
  timeChangeRequest,
  onTimeChangeRequestChange,
  methods,
  requireAdminReason = false,
  isSubmitting,
  onClose,
  onConfirm,
  onSignatureChange,
  onNotesTooShort
}: ClockOutConfirmModalProps) => {
  const { t } = useTranslation('dsp');
  const isConfirmingRef = useRef(false);
  const [timeChangeErrors, setTimeChangeErrors] =
    useState<ClockOutTimeChangeRequestErrors>({});
  const [frozenShiftSeconds, setFrozenShiftSeconds] =
    useState(totalShiftSeconds);

  useEffect(() => {
    if (!isOpen) {
      setTimeChangeErrors({});
      return;
    }

    setFrozenShiftSeconds(totalShiftSeconds);
  }, [isOpen]);

  const handleTimeChangeRequestChange = useCallback(
    (next: ClockOutTimeChangeRequestState) => {
      onTimeChangeRequestChange(next);
      setTimeChangeErrors((prev) => {
        if (!next.enabled) {
          return {};
        }

        const requestedEndedAtError = next.requestedEndedAt
          ? getClockOutRequestedTimeErrorMessage(
              clockInAt,
              next.requestedEndedAt,
              t
            )
          : prev.requestedEndedAt;

        return {
          requestedEndedAt: requestedEndedAtError,
          timeChangeReason: next.timeChangeReason.trim()
            ? undefined
            : prev.timeChangeReason
        };
      });
    },
    [clockInAt, onTimeChangeRequestChange, t]
  );
  const notesValue = methods.watch('notes') || '';
  const summaryLength = getShiftSummaryLength(notesValue);
  const summaryMeetsMinimum = summaryLength >= SHIFT_SUMMARY_MIN_LENGTH;
  const mileageAmount = methods.watch('mileageAmount');
  const parsedMileage =
    mileageAllowed && mileageAmount != null ? Number(mileageAmount) : null;
  const showMileageDetails =
    parsedMileage != null &&
    Number.isFinite(parsedMileage) &&
    parsedMileage > 0;

  const handleConfirm = async () => {
    if (isSubmitting || isConfirmingRef.current) return;
    isConfirmingRef.current = true;

    try {
      methods.setValue('draft', false, { shouldValidate: false });
      const validationFields = getClockOutConfirmValidationFields(
        parsedMileage,
        requireAdminReason
      );
      const isValid = await methods.trigger(validationFields);

      if (!isValid) {
        if (
          onNotesTooShort &&
          !hasMinimumShiftSummaryLength(methods.getValues('notes'))
        ) {
          onNotesTooShort();
        }
        // Wait for error markup to paint, then scroll the modal body — focus
        // alone does not move `.modalBodyRG` when the footer stays pinned.
        requestAnimationFrame(() => {
          requestAnimationFrame(() => {
            scrollClockOutModalErrorIntoView(methods, validationFields);
          });
        });
        return;
      }

      if (timeChangeRequest.enabled) {
        const nextTimeChangeErrors: ClockOutTimeChangeRequestErrors = {};

        if (!timeChangeRequest.requestedEndedAt) {
          nextTimeChangeErrors.requestedEndedAt = t(
            'newShift.clockOut.requestedTimeRequired'
          );
        } else {
          const requestedTimeError = getClockOutRequestedTimeErrorMessage(
            clockInAt,
            timeChangeRequest.requestedEndedAt,
            t
          );
          if (requestedTimeError) {
            nextTimeChangeErrors.requestedEndedAt = requestedTimeError;
          }
        }

        if (!timeChangeRequest.timeChangeReason.trim()) {
          nextTimeChangeErrors.timeChangeReason = t(
            'newShift.clockOut.timeChangeReasonRequired'
          );
        }

        if (Object.keys(nextTimeChangeErrors).length > 0) {
          setTimeChangeErrors(nextTimeChangeErrors);
          requestAnimationFrame(() => {
            requestAnimationFrame(() => {
              const target = document.querySelector<HTMLElement>(
                '[data-clock-out-modal] [data-clock-out-error="true"]'
              );
              if (!target) return;
              if (typeof target.scrollIntoView === 'function') {
                target.scrollIntoView({ behavior: 'smooth', block: 'center' });
              }
              target.focus({ preventScroll: true });
            });
          });
          return;
        }
      }

      setTimeChangeErrors({});
      await onConfirm();
    } finally {
      isConfirmingRef.current = false;
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      width="lg"
      parentClassName="z-[105]"
      className="!rounded-2xl"
      modalBodyRGClassName="!p-4 sm:!p-6"
      footerClassName="!px-4 sm:!px-6"
      footer={
        <Button
          variant="filled"
          title={
            isSubmitting
              ? t('newShift.clockOut.confirming')
              : t('newShift.clockOut.confirm')
          }
          onClick={() => void handleConfirm()}
          isLoading={isSubmitting}
          isDisabled={isSubmitting}
          className="min-h-12 w-full rounded-xl font-semibold!"
          parentClassName="w-full"
        />
      }
    >
      <div data-clock-out-modal className="flex flex-col gap-5">
        <header className="space-y-1">
          <h2 className="text-xl font-semibold text-foreground sm:text-2xl">
            {t('newShift.clockOut.title')}
          </h2>
          <p className="text-sm leading-6 text-muted-foreground">
            {t('newShift.clockOut.description')}
          </p>
        </header>

        {requireAdminReason ? (
          <TextArea
            name="adminTimeReason"
            label={t('newShift.clockOut.adminTimeReasonLabel', {
              defaultValue: 'Reason for Admin time'
            })}
            placeholder={t('newShift.clockOut.adminTimeReasonPlaceholder', {
              defaultValue: 'Why was Admin time used during this shift?'
            })}
            isRequired
            rows={3}
            value={methods.watch('adminTimeReason') || ''}
            onChange={(event) =>
              methods.setValue('adminTimeReason', event.target.value, {
                shouldValidate: true,
                shouldDirty: true
              })
            }
            error={methods.formState.errors.adminTimeReason?.message}
          />
        ) : null}

        <VoiceTextField
          id="clock-out-shift-summary"
          name="notes"
          label={t('newShift.shiftNotesLabel')}
          hint={t('newShift.shiftSummaryHint')}
          isRequired
          showStatus
          showReset
          value={notesValue}
          onChange={(value) =>
            methods.setValue('notes', value, {
              shouldValidate: true,
              shouldDirty: true
            })
          }
          error={methods.formState.errors.notes?.message}
        />
        <p
          id="clock-out-shift-summary-count"
          data-testid="clock-out-shift-summary-count"
          aria-live="polite"
          className={clsx(
            '-mt-3 text-right text-xs tabular-nums',
            summaryMeetsMinimum ? 'text-green' : 'text-muted-foreground'
          )}
        >
          {summaryLength}/{SHIFT_SUMMARY_MIN_LENGTH}
        </p>

        {medicationSupportRequired ? (
          <div className="space-y-3 rounded-xl border border-border bg-muted/40 p-4">
            <label className="flex items-start gap-3 cursor-pointer">
              <input
                type="checkbox"
                className="checkbox_icon mt-1 size-4 appearance-none border-2 border-border rounded-md bg-input-background checked:bg-primary checked:border-primary focus:ring-2 focus:ring-primary/30 cursor-pointer"
                checked={Boolean(methods.watch('medicationSupportProvided'))}
                onChange={(e) =>
                  methods.setValue(
                    'medicationSupportProvided',
                    e.target.checked,
                    { shouldDirty: true }
                  )
                }
              />
              <span>
                <span className="text-sm font-medium text-foreground block">
                  {t('newShift.medicationSupportProvided')}
                </span>
                <span className="text-xs text-muted-foreground block mt-1">
                  {t('newShift.medicationSupportProvidedHint')}
                </span>
              </span>
            </label>
            {methods.watch('medicationSupportProvided') && clientId ? (
              <MedicationSupportShiftPanel
                patientId={clientId}
                dspName={methods.watch('attestationName') || ''}
              />
            ) : null}
          </div>
        ) : null}

        {mileageAllowed ? (
          <div className="space-y-4 rounded-xl border border-border bg-muted/40 p-4">
            {remainingMiles != null && Number.isFinite(remainingMiles) ? (
              <p className="text-sm font-medium text-foreground">
                {t('newShift.clockOut.remainingMilesThisMonth', {
                  miles: remainingMiles.toFixed(1)
                })}
              </p>
            ) : null}
            <InputField
              id="clock-out-mileage-amount"
              name="mileageAmount"
              type="number"
              min={0}
              step="0.1"
              label={t('newShift.clockOut.mileageLabel')}
              info={t('newShift.clockOut.mileageHint')}
              value={mileageAmount == null ? '' : String(mileageAmount)}
              onChange={(event) => {
                const nextValue = event.target.value;
                methods.setValue(
                  'mileageAmount',
                  nextValue === '' ? null : Number(nextValue),
                  { shouldValidate: true, shouldDirty: true }
                );
                if (nextValue === '' || Number(nextValue) <= 0) {
                  methods.setValue('mileageDestinations', '', {
                    shouldValidate: false
                  });
                  methods.setValue('mileageSupportedNeed', '', {
                    shouldValidate: false
                  });
                }
              }}
              error={methods.formState.errors.mileageAmount?.message}
            />

            {showMileageDetails ? (
              <>
                <VoiceTextField
                  id="clock-out-mileage-destinations"
                  name="mileageDestinations"
                  label={t('newShift.clockOut.mileageDestinationsLabel')}
                  isRequired
                  showStatus
                  value={methods.watch('mileageDestinations') || ''}
                  onChange={(value) =>
                    methods.setValue('mileageDestinations', value, {
                      shouldValidate: true,
                      shouldDirty: true
                    })
                  }
                  error={methods.formState.errors.mileageDestinations?.message}
                />
                <VoiceTextField
                  id="clock-out-mileage-supported-need"
                  name="mileageSupportedNeed"
                  label={t('newShift.clockOut.mileageSupportedNeedLabel')}
                  isRequired
                  showStatus
                  value={methods.watch('mileageSupportedNeed') || ''}
                  onChange={(value) =>
                    methods.setValue('mileageSupportedNeed', value, {
                      shouldValidate: true,
                      shouldDirty: true
                    })
                  }
                  error={methods.formState.errors.mileageSupportedNeed?.message}
                />
              </>
            ) : null}
          </div>
        ) : null}

        {isOpen ? (
          <RequestClockOutTimeChangeFields
            clockInAt={clockInAt}
            totalShiftSeconds={frozenShiftSeconds}
            disabled={isSubmitting}
            value={timeChangeRequest}
            errors={timeChangeErrors}
            onChange={handleTimeChangeRequestChange}
          />
        ) : null}

        <ShiftAcknowledgement
          methods={methods}
          nameReadOnly
          adoptTypedNameSignature
          onSignatureChange={onSignatureChange}
          variant="modal"
          sectionId="clock-out-acknowledgement"
        />
      </div>
    </Modal>
  );
};

export default ClockOutConfirmModal;
