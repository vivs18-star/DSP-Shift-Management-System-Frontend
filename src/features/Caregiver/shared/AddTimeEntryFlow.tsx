import { useState } from 'react';

import AddTimeEntryFormModal from '@features/Caregiver/CurrentShift/AddTimeEntryFormModal';
import AddTimeEntryWizardModal from '@features/Caregiver/CurrentShift/AddTimeEntryWizardModal';
import { prepareTimeEntryDraft } from '@features/Caregiver/CurrentShift/prepareTimeEntryDraft';
import Button from '@lib/Common/Button';
import { useTranslation } from 'react-i18next';

import { showToast } from '@/helper';

import type { ClockInWizardResult } from './ClockInWizardModal';

type TimeEntryDraft = {
  visitId: string;
  clientId: string;
  address: string;
};

type AddTimeEntryFlowProps = {
  disabled?: boolean;
  className?: string;
};

/**
 * Wizard + form modal for retrospective shift submission (Add Time Entry).
 * Intended for Current Shift when the DSP is not clocked in.
 */
export default function AddTimeEntryFlow({
  disabled = false,
  className
}: AddTimeEntryFlowProps) {
  const { t } = useTranslation('dsp');
  const [wizardOpen, setWizardOpen] = useState(false);
  const [timeEntryDraft, setTimeEntryDraft] = useState<TimeEntryDraft | null>(
    null
  );
  const [isPreparingTimeEntry, setIsPreparingTimeEntry] = useState(false);

  const handleWizardComplete = async (result: ClockInWizardResult) => {
    setIsPreparingTimeEntry(true);
    try {
      const visitId = await prepareTimeEntryDraft(result);
      setTimeEntryDraft({
        visitId,
        clientId: result.clientId,
        address: result.address
      });
      setWizardOpen(false);
    } catch (error) {
      console.error('Failed to prepare time entry draft', error);
      showToast(
        t('timeEntry.messages.prepareFailed', {
          defaultValue: 'Unable to start time entry. Please try again.'
        }),
        'ERROR'
      );
    } finally {
      setIsPreparingTimeEntry(false);
    }
  };

  return (
    <>
      <Button
        type="button"
        variant="none"
        title={t('timeEntry.addTimeEntry', { defaultValue: 'Add Time Entry' })}
        isLoading={isPreparingTimeEntry}
        isDisabled={disabled || isPreparingTimeEntry}
        onClick={() => setWizardOpen(true)}
        className={
          className ??
          'h-10 rounded-lg bg-dsp-cta px-5 text-sm font-semibold text-on-brand hover:bg-dsp-cta/90'
        }
      />
      <AddTimeEntryWizardModal
        isOpen={wizardOpen}
        onClose={() => setWizardOpen(false)}
        onComplete={(result) => void handleWizardComplete(result)}
      />
      {timeEntryDraft ? (
        <AddTimeEntryFormModal
          isOpen
          visitId={timeEntryDraft.visitId}
          clientId={timeEntryDraft.clientId}
          address={timeEntryDraft.address}
          onClose={() => setTimeEntryDraft(null)}
          onSubmitted={() => setTimeEntryDraft(null)}
        />
      ) : null}
    </>
  );
}
