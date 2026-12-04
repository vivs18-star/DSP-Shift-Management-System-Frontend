import { useEffect, useMemo, useState } from 'react';

import { useCreateClientRelationsCall } from '@api/patient';
import VoiceTextField from '@features/Caregiver/NewShift/components/VoiceTextField';
import Button from '@lib/Common/Button';
import {
  toUtcIsoFromPickerDate,
  CustomDatePicker
} from '@lib/Common/CustomDatePicker';
import Modal from '@lib/Common/Modal';
import moment from 'moment-timezone';
import { useTranslation } from 'react-i18next';

import { getPreferredTimezone } from '@/helper/preferredTimezone';

type RecordClientRelationsCallModalProps = {
  isOpen: boolean;
  onClose: () => void;
  clientId: string;
  clientName?: string;
  onSaved?: () => void;
};

const RecordClientRelationsCallModal = ({
  isOpen,
  onClose,
  clientId,
  clientName,
  onSaved
}: RecordClientRelationsCallModalProps) => {
  const { t } = useTranslation('clients');
  const createMutation = useCreateClientRelationsCall(clientId);
  const [callDateTime, setCallDateTime] = useState<string | null>(() =>
    moment().tz(getPreferredTimezone()).toISOString()
  );
  const [notes, setNotes] = useState('');
  const [concerns, setConcerns] = useState('');
  const [errors, setErrors] = useState<{
    callDateTime?: string;
  }>({});

  useEffect(() => {
    if (!isOpen) return;
    setCallDateTime(moment().tz(getPreferredTimezone()).toISOString());
    setNotes('');
    setConcerns('');
    setErrors({});
  }, [isOpen, clientId]);

  const maxDate = useMemo(
    () => moment().tz(getPreferredTimezone()).endOf('minute').toDate(),
    [isOpen]
  );

  const validate = () => {
    const nextErrors: { callDateTime?: string } = {};
    if (!callDateTime) {
      nextErrors.callDateTime = t('contactNotes.callDateTimeRequired');
    } else if (
      moment(callDateTime).isAfter(
        moment().tz(getPreferredTimezone()).endOf('minute')
      )
    ) {
      nextErrors.callDateTime = t('contactNotes.callDateTimeFuture');
    }
    setErrors(nextErrors);
    return Object.keys(nextErrors).length === 0;
  };

  const handleSave = async () => {
    if (!validate() || !callDateTime) return;

    await createMutation.mutateAsync({
      callDateTime,
      notes: notes.trim() || undefined,
      concerns: concerns.trim() || undefined
    });

    onSaved?.();
    onClose();
  };

  const title = clientName?.trim()
    ? t('contactNotes.recordTitleWithClient', { clientName: clientName.trim() })
    : t('contactNotes.recordTitle');

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={title}
      width="lg"
      contentClassName="p-4 sm:p-6"
      footer={
        <div className="flex justify-end gap-2">
          <Button type="button" variant="outline" onClick={onClose}>
            {t('contactNotes.cancel')}
          </Button>
          <Button
            type="button"
            variant="filled"
            title={t('contactNotes.save')}
            onClick={() => void handleSave()}
            isLoading={createMutation.isPending}
            isDisabled={createMutation.isPending}
          />
        </div>
      }
    >
      <div className="space-y-4">
        <CustomDatePicker
          id="client-relations-call-date-time"
          label={t('contactNotes.dateTime')}
          isRequired
          selected={callDateTime}
          onChange={(value) => {
            if (!value) {
              setCallDateTime(null);
              return;
            }

            setCallDateTime(
              typeof value === 'string' ? value : toUtcIsoFromPickerDate(value)
            );
            setErrors((prev) => ({ ...prev, callDateTime: undefined }));
          }}
          showTimeSelect={false}
          showTimeInput
          timeIntervals={1}
          dateFormat="MM/dd/yyyy h:mm aa"
          maxDate={maxDate}
          error={errors.callDateTime}
        />

        <VoiceTextField
          id="client-relations-call-notes"
          label={t('contactNotes.notes')}
          placeholder={t('contactNotes.notesPlaceholder')}
          value={notes}
          onChange={setNotes}
          rows={3}
          showStatus
          showReset
          isDisabled={createMutation.isPending}
        />

        <VoiceTextField
          id="client-relations-call-concerns"
          label={t('contactNotes.concerns')}
          placeholder={t('contactNotes.concernsPlaceholder')}
          value={concerns}
          onChange={setConcerns}
          rows={3}
          showStatus
          showReset
          isDisabled={createMutation.isPending}
        />
      </div>
    </Modal>
  );
};

export default RecordClientRelationsCallModal;
