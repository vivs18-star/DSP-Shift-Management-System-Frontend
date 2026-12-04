import { memo, useCallback, useMemo, useRef, type ChangeEvent } from 'react';

import { END_TIME_CHANGE_REASONS } from '@features/Caregiver/TimeCardAdjustment/constants';
import { formatDateTime12Hour, formatElapsedSeconds } from '@helper/dateUtils';
import CheckboxField from '@lib/Common/CheckBox';
import { CustomDatePicker } from '@lib/Common/CustomDatePicker';
import Select from '@lib/Common/Select';
import moment from 'moment';
import { useTranslation } from 'react-i18next';

export type ClockOutTimeChangeRequestState = {
  enabled: boolean;
  requestedEndedAt: Date | null;
  timeChangeReason: string;
};

export type ClockOutTimeChangeRequestErrors = {
  requestedEndedAt?: string;
  timeChangeReason?: string;
};

type Props = {
  clockInAt: Date | string | null;
  totalShiftSeconds?: number;
  disabled?: boolean;
  value: ClockOutTimeChangeRequestState;
  errors?: ClockOutTimeChangeRequestErrors;
  onChange: (next: ClockOutTimeChangeRequestState) => void;
};

const EMPTY_STATE: ClockOutTimeChangeRequestState = {
  enabled: false,
  requestedEndedAt: null,
  timeChangeReason: ''
};

const RequestClockOutTimeChangeFields = ({
  clockInAt,
  totalShiftSeconds = 0,
  disabled = false,
  value,
  errors = {},
  onChange
}: Props) => {
  const { t } = useTranslation('dsp');
  // Snapshot at mount — avoid tying picker bounds to NewShift's 1s shift timer re-renders.
  const boundsRef = useRef({
    recordedAt: new Date(),
    maxDate: moment().endOf('minute').toDate()
  });

  const minDate = useMemo(() => {
    if (!clockInAt) return undefined;
    return moment(clockInAt).startOf('minute').toDate();
  }, [clockInAt]);

  const reasonOptions = useMemo(
    () =>
      END_TIME_CHANGE_REASONS.map((reason) => ({
        label: reason,
        value: reason
      })),
    []
  );

  const selectedReason = value.timeChangeReason
    ? (reasonOptions.find(
        (option) => option.value === value.timeChangeReason
      ) ?? null)
    : null;

  const handleToggle = useCallback(
    (event: ChangeEvent<HTMLInputElement>) => {
      const enabled = event.target.checked;
      onChange(
        enabled
          ? {
              ...value,
              enabled: true,
              requestedEndedAt:
                value.requestedEndedAt ?? boundsRef.current.recordedAt
            }
          : { ...EMPTY_STATE }
      );
    },
    [onChange, value]
  );

  const handleRequestedTimeChange = useCallback(
    (date: Date | string) => {
      onChange({
        ...value,
        requestedEndedAt: date instanceof Date ? date : new Date(date)
      });
    },
    [onChange, value]
  );

  const handleReasonChange = useCallback(
    (option: unknown) => {
      onChange({
        ...value,
        timeChangeReason:
          (option as { label: string; value: string } | null)?.value ?? ''
      });
    },
    [onChange, value]
  );

  const clockInLabel = useMemo(() => {
    if (!clockInAt) return '—';
    const iso =
      clockInAt instanceof Date ? clockInAt.toISOString() : String(clockInAt);
    return formatDateTime12Hour(iso) || '—';
  }, [clockInAt]);

  return (
    <div className="space-y-4 rounded-xl border border-border bg-muted/40 p-4">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div className="space-y-1">
          <p className="text-sm font-medium text-foreground">
            {t('newShift.clockOut.clockInTimeLabel')}
          </p>
          <p className="text-base font-semibold text-foreground">
            {clockInLabel}
          </p>
        </div>

        <div className="space-y-1">
          <p className="text-sm font-medium text-foreground">
            {t('newShift.clockOut.recordedTimeLabel')}
          </p>
          <p className="text-base font-semibold text-foreground">
            {formatDateTime12Hour(boundsRef.current.recordedAt.toISOString())}
          </p>
        </div>
      </div>

      <div className="space-y-1">
        <p className="text-sm font-medium text-foreground">
          {t('newShift.clockOut.totalShiftTimeLabel')}
        </p>
        <p className="text-base font-semibold text-foreground tabular-nums">
          {formatElapsedSeconds(totalShiftSeconds)}
        </p>
      </div>

      <p className="text-xs text-muted-foreground">
        {t('newShift.clockOut.recordedTimeHint')}
      </p>

      <CheckboxField
        id="clock-out-time-change-enabled"
        name="clockOutTimeChangeEnabled"
        label={t('newShift.clockOut.requestTimeChangeLabel')}
        isChecked={value.enabled}
        isDisabled={disabled}
        onChange={handleToggle}
      />

      {value.enabled ? (
        <div className="space-y-4">
          <div
            tabIndex={errors.requestedEndedAt ? -1 : undefined}
            data-clock-out-error={errors.requestedEndedAt ? 'true' : undefined}
          >
            <CustomDatePicker
              id="clock-out-requested-ended-at"
              label={t('newShift.clockOut.requestedTimeLabel')}
              isRequired
              selected={value.requestedEndedAt}
              onChange={handleRequestedTimeChange}
              showTimeSelect={false}
              showTimeInput
              timeIntervals={1}
              dateFormat="MM/dd/yyyy h:mm aa"
              minDate={minDate}
              maxDate={boundsRef.current.maxDate}
              disabled={disabled}
              placeholderText={t('newShift.clockOut.requestedTimePlaceholder')}
              error={errors.requestedEndedAt}
            />
          </div>

          <div
            tabIndex={errors.timeChangeReason ? -1 : undefined}
            data-clock-out-error={errors.timeChangeReason ? 'true' : undefined}
          >
            <Select
              id="clock-out-time-change-reason"
              label={t('newShift.clockOut.timeChangeReasonLabel')}
              isRequired
              options={reasonOptions}
              value={selectedReason}
              onChange={handleReasonChange}
              placeholder={t('newShift.clockOut.timeChangeReasonPlaceholder')}
              isDisabled={disabled}
              error={errors.timeChangeReason}
            />
          </div>
        </div>
      ) : null}
    </div>
  );
};

export default memo(RequestClockOutTimeChangeFields);
