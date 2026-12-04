import { useEffect, useMemo, useRef, useState } from 'react';

import Button from '@lib/Common/Button';
import { CustomDatePicker } from '@lib/Common/CustomDatePicker';
import InputField from '@lib/Common/Input';
import Modal from '@lib/Common/Modal';
import Select, { type SelectOption } from '@lib/Common/Select';
import TimeSelect from '@lib/Common/TimeSelect';
import moment from 'moment-timezone';
import { useTranslation } from 'react-i18next';

import { getPreferredTimezone } from '@/helper/preferredTimezone';

import { resolveIncidentOccurredAtIso } from './reportIncidentTimeUtils';

import type { MedicalProfessionalType } from '@api/types/shiftMedicalProfessionalVisit.dto';

type AddMedicalProfessionalVisitModalProps = {
  isOpen: boolean;
  onClose: () => void;
  onAdd: (input: {
    professionalType: MedicalProfessionalType;
    otherProfessionalType?: string;
    visitedAt: string;
    reason: string;
  }) => Promise<unknown>;
  disabled?: boolean;
};

const nowInPreferredTimezone = () => moment.tz(getPreferredTimezone());

const AddMedicalProfessionalVisitModal: React.FC<
  AddMedicalProfessionalVisitModalProps
> = ({ isOpen, onClose, onAdd, disabled = false }) => {
  const { t } = useTranslation(['dsp', 'common']);
  const [professionalType, setProfessionalType] =
    useState<MedicalProfessionalType | null>(null);
  const [otherType, setOtherType] = useState('');
  const [visitDate, setVisitDate] = useState('');
  const [timeValue, setTimeValue] = useState('');
  const [reason, setReason] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const wasOpenRef = useRef(false);

  const typeOptions: SelectOption[] = useMemo(
    () => [
      {
        value: 'MEDICAL_PROFESSIONAL',
        label: t(
          'newShift.medicalProfessionalVisits.types.medicalProfessional',
          {
            defaultValue: 'Medical Professional'
          }
        )
      },
      {
        value: 'CONSULTANT',
        label: t('newShift.medicalProfessionalVisits.types.consultant', {
          defaultValue: 'Consultant'
        })
      },
      {
        value: 'THERAPIST',
        label: t('newShift.medicalProfessionalVisits.types.therapist', {
          defaultValue: 'Therapist'
        })
      },
      {
        value: 'OTHER',
        label: t('newShift.medicalProfessionalVisits.types.other', {
          defaultValue: 'Other'
        })
      }
    ],
    [t]
  );

  const selectedTypeOption =
    typeOptions.find((option) => option.value === professionalType) ?? null;

  const { minSelectableTime, maxSelectableTime } = useMemo(() => {
    const now = nowInPreferredTimezone();
    const todayYmd = now.format('YYYY-MM-DD');
    const dayStart = now.clone().startOf('day').toDate();
    if (visitDate === todayYmd) {
      return {
        minSelectableTime: dayStart,
        maxSelectableTime: now.toDate()
      };
    }
    return {
      minSelectableTime: dayStart,
      maxSelectableTime: now.clone().endOf('day').toDate()
    };
  }, [visitDate]);

  useEffect(() => {
    if (!isOpen) {
      wasOpenRef.current = false;
      return;
    }
    if (wasOpenRef.current) return;
    wasOpenRef.current = true;

    const now = nowInPreferredTimezone();
    setProfessionalType(null);
    setOtherType('');
    setVisitDate(now.format('YYYY-MM-DD'));
    setTimeValue(now.format('HH:mm'));
    setReason('');
    setIsSubmitting(false);
  }, [isOpen]);

  const trimmedReason = reason.trim();
  const trimmedOther = otherType.trim();
  const canSubmit =
    Boolean(professionalType) &&
    Boolean(visitDate) &&
    Boolean(timeValue) &&
    trimmedReason.length > 0 &&
    (professionalType !== 'OTHER' || trimmedOther.length > 0) &&
    !isSubmitting &&
    !disabled;

  const handleTimeChange = (newTime: string) => {
    if (!newTime) {
      setTimeValue('');
      return;
    }
    const now = nowInPreferredTimezone();
    const todayYmd = now.format('YYYY-MM-DD');
    const currentTime = now.format('HH:mm');
    if (visitDate === todayYmd && newTime > currentTime) {
      setTimeValue(currentTime);
      return;
    }
    setTimeValue(newTime);
  };

  const handleSubmit = async () => {
    if (!canSubmit || !professionalType) return;
    setIsSubmitting(true);
    try {
      await onAdd({
        professionalType,
        ...(professionalType === 'OTHER'
          ? { otherProfessionalType: trimmedOther }
          : {}),
        visitedAt: resolveIncidentOccurredAtIso(visitDate, timeValue),
        reason: trimmedReason
      });
      onClose();
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={t('newShift.medicalProfessionalVisits.addTitle', {
        defaultValue: 'Add Medical Professional Visit'
      })}
      width="sm"
      footerInnerClassName="gap-3"
      footer={
        <>
          <Button
            type="button"
            variant="outline"
            title={t('common:buttons.cancel')}
            onClick={onClose}
            isDisabled={isSubmitting}
            className="w-full rounded-10px font-medium!"
            parentClassName="w-1/2"
          />
          <Button
            type="button"
            variant="filled"
            title={t('common:buttons.add', { defaultValue: 'Add' })}
            isLoading={isSubmitting}
            isDisabled={!canSubmit}
            onClick={() => void handleSubmit()}
            className="w-full rounded-10px font-medium!"
            parentClassName="w-1/2"
          />
        </>
      }
    >
      <div className="flex flex-col gap-4 touch-auto">
        <Select
          label={t('newShift.medicalProfessionalVisits.professionalType', {
            defaultValue: 'Medical Professional'
          })}
          isRequired
          options={typeOptions}
          value={selectedTypeOption}
          onChange={(option) => {
            const next = option as SelectOption | null;
            setProfessionalType(
              (next?.value as MedicalProfessionalType | undefined) ?? null
            );
            if (next?.value !== 'OTHER') setOtherType('');
          }}
          placeholder={t(
            'newShift.medicalProfessionalVisits.professionalTypePlaceholder',
            { defaultValue: 'Select type' }
          )}
        />
        {professionalType === 'OTHER' ? (
          <InputField
            name="otherProfessionalType"
            type="text"
            label={t('newShift.medicalProfessionalVisits.otherType', {
              defaultValue: 'Other'
            })}
            value={otherType}
            onChange={(e) => setOtherType(e.target.value)}
            isRequired
            placeholder={t(
              'newShift.medicalProfessionalVisits.otherTypePlaceholder',
              { defaultValue: 'Describe the professional type' }
            )}
            inputClassName="h-10! min-h-10! py-2! text-sm! rounded-xl!"
          />
        ) : null}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <CustomDatePicker
            label={t('newShift.medicalProfessionalVisits.date', {
              defaultValue: 'Date'
            })}
            selected={
              visitDate
                ? moment
                    .tz(visitDate, 'YYYY-MM-DD', getPreferredTimezone())
                    .toDate()
                : null
            }
            onChange={(value) => {
              if (!value) {
                setVisitDate('');
                return;
              }
              setVisitDate(
                moment(value).tz(getPreferredTimezone()).format('YYYY-MM-DD')
              );
            }}
            maxDate={nowInPreferredTimezone().toDate()}
            dateFormat="MMM dd, yyyy"
          />
          <TimeSelect
            label={t('newShift.medicalProfessionalVisits.time', {
              defaultValue: 'Time'
            })}
            value={timeValue}
            onChange={handleTimeChange}
            isISOString={false}
            timeIntervals={1}
            minTime={minSelectableTime}
            maxTime={maxSelectableTime}
            parentClassName="w-full touch-auto"
            className="min-h-10! h-10! py-2! text-sm! rounded-xl!"
            labelClassName="text-muted-foreground text-sm font-medium mb-2 block leading-5"
            portalId="medical-professional-visit-time-portal"
          />
        </div>
        <InputField
          name="medicalVisitReason"
          type="text"
          label={t('newShift.medicalProfessionalVisits.reason', {
            defaultValue: 'Reason'
          })}
          value={reason}
          onChange={(e) => setReason(e.target.value)}
          isRequired
          placeholder={t(
            'newShift.medicalProfessionalVisits.reasonPlaceholder',
            { defaultValue: 'Brief reason for the visit' }
          )}
          inputClassName="h-10! min-h-10! py-2! text-sm! rounded-xl!"
        />
      </div>
    </Modal>
  );
};

export default AddMedicalProfessionalVisitModal;
