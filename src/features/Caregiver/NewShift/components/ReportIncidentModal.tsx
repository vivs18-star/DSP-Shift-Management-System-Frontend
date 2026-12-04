import { useEffect, useMemo, useRef, useState } from 'react';

import { useCreateShiftIncident } from '@api/shiftIncident';
import Button from '@lib/Common/Button';
import Icon from '@lib/Common/Icon';
import InputField from '@lib/Common/Input';
import Modal from '@lib/Common/Modal';
import TimeSelect from '@lib/Common/TimeSelect';
import moment from 'moment-timezone';
import { useTranslation } from 'react-i18next';

import { showToast } from '@/helper';
import { getPreferredTimezone } from '@/helper/preferredTimezone';

import {
  formatIncidentDateLabel,
  resolveIncidentOccurredAtIso
} from './reportIncidentTimeUtils';
import VoiceTextField from './VoiceTextField';

const LOCATION_FIELD_CLASSNAME =
  'w-full min-h-10 py-2 px-4 border border-solid border-border rounded-xl text-sm text-foreground bg-input-background placeholder:text-muted-foreground focus:outline-1 focus:outline-primary transition-all ease-in-out duration-300 touch-auto';

type ReportIncidentModalProps = {
  isOpen: boolean;
  onClose: () => void;
  visitId: string;
  clientName: string;
  /** The shift's current address - shown as initial value, editable but not persisted back. */
  initialLocation: string;
  /** Held in the parent so a re-render during submit cannot flash the form again. */
  showSuccess?: boolean;
  onSubmitted?: () => void;
};

const nowInPreferredTimezone = () => moment.tz(getPreferredTimezone());

/**
 * DSP-facing incident report. Autofills Date/Time/Client/Location; date is
 * read-only while time and location are editable. Details are required free
 * text. Submitting is uncapped — every submit creates a fresh admin alert.
 *
 * Location edits are sent with the incident but do NOT update the shift address.
 * Time cannot be set to the future.
 */
const ReportIncidentModal: React.FC<ReportIncidentModalProps> = ({
  isOpen,
  onClose,
  visitId,
  clientName,
  initialLocation,
  showSuccess = false,
  onSubmitted
}) => {
  const { t } = useTranslation(['dsp', 'common']);
  const [details, setDetails] = useState('');
  const [locationValue, setLocationValue] = useState(initialLocation);
  const [incidentDate, setIncidentDate] = useState('');
  const [timeValue, setTimeValue] = useState('');
  const defaultOccurredAtRef = useRef('');
  const originalLocationRef = useRef('');
  const wasOpenRef = useRef(false);
  const { mutateAsync: createIncident, isPending } = useCreateShiftIncident();

  // react-datepicker requires minTime + maxTime together to gray out future slots
  const { minSelectableTime, maxSelectableTime } = useMemo(() => {
    const now = nowInPreferredTimezone();
    const todayYmd = now.format('YYYY-MM-DD');
    const dayStart = now.clone().startOf('day').toDate();
    if (incidentDate === todayYmd) {
      return {
        minSelectableTime: dayStart,
        maxSelectableTime: now.toDate()
      };
    }
    return {
      minSelectableTime: dayStart,
      maxSelectableTime: now.clone().endOf('day').toDate()
    };
  }, [incidentDate]);

  useEffect(() => {
    if (!isOpen) {
      wasOpenRef.current = false;
      return;
    }

    if (wasOpenRef.current || showSuccess) {
      return;
    }

    wasOpenRef.current = true;

    const now = nowInPreferredTimezone();
    const nextDate = now.format('YYYY-MM-DD');
    const nextTime = now.format('HH:mm');
    defaultOccurredAtRef.current = now.toISOString();
    originalLocationRef.current = initialLocation;
    setDetails('');
    setLocationValue(initialLocation);
    setIncidentDate(nextDate);
    setTimeValue(nextTime);
  }, [isOpen, showSuccess, initialLocation]);

  const trimmedDetails = details.trim();
  const canSubmit =
    trimmedDetails.length > 0 &&
    Boolean(incidentDate) &&
    Boolean(timeValue) &&
    !isPending;

  const handleTimeChange = (newTime: string) => {
    if (!newTime) {
      setTimeValue('');
      return;
    }
    const now = nowInPreferredTimezone();
    const todayYmd = now.format('YYYY-MM-DD');
    const currentTime = now.format('HH:mm');
    if (incidentDate === todayYmd && newTime > currentTime) {
      setTimeValue(currentTime);
      return;
    }
    setTimeValue(newTime);
  };

  const handleSubmit = async () => {
    if (!canSubmit || showSuccess) return;
    const trimmedLocation = locationValue.trim();
    const occurredAtIso = resolveIncidentOccurredAtIso(incidentDate, timeValue);

    try {
      await createIncident({
        visitId,
        occurredAt: occurredAtIso,
        defaultOccurredAt: defaultOccurredAtRef.current,
        location: trimmedLocation || undefined,
        originalLocation: originalLocationRef.current || undefined,
        details: trimmedDetails
      });

      onSubmitted?.();
    } catch {
      showToast(t('newShift.sections.reportIncidentError'), 'ERROR');
    }
  };

  const handleClose = () => {
    onClose();
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={handleClose}
      title={
        showSuccess
          ? t('newShift.sections.reportIncidentThankYouTitle')
          : t('newShift.sections.reportIncident')
      }
      width="sm"
      footerInnerClassName="gap-3"
      footer={
        showSuccess ? (
          <Button
            type="button"
            variant="filled"
            title={t('common:buttons.ok')}
            onClick={handleClose}
            className="w-full rounded-10px font-medium!"
          />
        ) : (
          <>
            <Button
              type="button"
              variant="outline"
              title={t('common:buttons.cancel')}
              onClick={handleClose}
              isDisabled={isPending}
              className="w-full rounded-10px font-medium!"
              parentClassName="w-1/2"
            />
            <Button
              type="button"
              variant="filled"
              title={t('common:buttons.submit')}
              isLoading={isPending}
              isDisabled={!canSubmit}
              onClick={handleSubmit}
              className="w-full rounded-10px font-medium!"
              parentClassName="w-1/2"
            />
          </>
        )
      }
    >
      {showSuccess ? (
        <div className="flex flex-col items-center text-center gap-4 py-2">
          <div className="w-16 h-16 rounded-full flex items-center justify-center bg-green-50 dark:bg-green-900/40">
            <Icon
              name="circlecheck"
              className="icon-wrapper w-6 h-6 text-green-500"
            />
          </div>
          <p className="text-sm text-text-secondary">
            {t('newShift.sections.reportIncidentThankYouBody')}
          </p>
        </div>
      ) : (
        <div className="flex flex-col gap-4 touch-auto">
          <div className="grid grid-cols-2 gap-4">
            <InputField
              name="incidentDate"
              type="text"
              label={t('newShift.sections.reportIncidentDate')}
              value={formatIncidentDateLabel(incidentDate)}
              isDisabled
              inputClassName="h-10! min-h-10! py-2! text-sm! rounded-xl!"
            />
            <TimeSelect
              label={t('newShift.sections.reportIncidentTime')}
              value={timeValue}
              onChange={handleTimeChange}
              isISOString={false}
              timeIntervals={1}
              minTime={minSelectableTime}
              maxTime={maxSelectableTime}
              parentClassName="w-full touch-auto"
              className="min-h-10! h-10! py-2! text-sm! rounded-xl!"
              labelClassName="text-muted-foreground text-sm font-medium mb-2 block leading-5"
              portalId="report-incident-time-portal"
            />
          </div>
          <InputField
            name="incidentClient"
            type="text"
            label={t('newShift.sections.reportIncidentClient')}
            value={clientName}
            isDisabled
            inputClassName="h-10! min-h-10! py-2! text-sm! rounded-xl!"
          />
          <div className="touch-auto">
            <label className="text-muted-foreground text-sm font-medium mb-2 block leading-5">
              {t('newShift.sections.reportIncidentLocation')}
            </label>
            <textarea
              name="incidentLocation"
              rows={2}
              value={locationValue}
              onChange={(e) => setLocationValue(e.target.value)}
              autoComplete="off"
              placeholder={t('newShift.sections.reportIncidentLocationUnknown')}
              className={LOCATION_FIELD_CLASSNAME}
            />
          </div>
          <VoiceTextField
            id="report-incident-details"
            name="incidentDetails"
            label={t('newShift.sections.reportIncidentDetails')}
            placeholder={t(
              'newShift.sections.reportIncidentDetailsPlaceholder'
            )}
            value={details}
            onChange={setDetails}
            isRequired
            rows={5}
          />
        </div>
      )}
    </Modal>
  );
};

export default ReportIncidentModal;
