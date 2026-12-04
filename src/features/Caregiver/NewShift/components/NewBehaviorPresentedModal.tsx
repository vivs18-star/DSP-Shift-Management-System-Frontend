import { useState } from 'react';

import { useCreateShiftBehaviorReport } from '@api/shiftBehaviorReport';
import Button from '@lib/Common/Button';
import Modal from '@lib/Common/Modal';
import { useTranslation } from 'react-i18next';

import { showToast } from '@/helper';

import VoiceTextField from './VoiceTextField';

type NewBehaviorPresentedModalProps = {
  isOpen: boolean;
  onClose: () => void;
  visitId: string;
  onRequestIncidentReport: () => void;
};

type Step = 'describe' | 'followUp';

/**
 * DSP reports new client behavior during a shift. Submits an admin alert,
 * then optionally routes to the incident report flow.
 */
const NewBehaviorPresentedModal: React.FC<NewBehaviorPresentedModalProps> = ({
  isOpen,
  onClose,
  visitId,
  onRequestIncidentReport
}) => {
  const { t } = useTranslation(['dsp', 'common']);
  const [step, setStep] = useState<Step>('describe');
  const [description, setDescription] = useState('');
  const { mutateAsync: createBehaviorReport, isPending } =
    useCreateShiftBehaviorReport();

  const trimmedDescription = description.trim();
  const canSubmit = trimmedDescription.length > 0 && !isPending;

  const resetAndClose = () => {
    setStep('describe');
    setDescription('');
    onClose();
  };

  const handleSubmitDescription = async () => {
    if (!canSubmit) return;
    try {
      await createBehaviorReport({
        visitId,
        description: trimmedDescription
      });
      setStep('followUp');
    } catch {
      showToast(t('newShift.sections.newBehaviorPresentedError'), 'ERROR');
    }
  };

  const handleDescriptionKeyDown = (
    event: React.KeyboardEvent<HTMLInputElement | HTMLTextAreaElement>
  ) => {
    if (event.key === 'Enter' && !event.shiftKey) {
      event.preventDefault();
      void handleSubmitDescription();
    }
  };

  const handleIncidentChoice = (wantsIncidentReport: boolean) => {
    resetAndClose();
    if (wantsIncidentReport) {
      onRequestIncidentReport();
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={resetAndClose}
      title={t('newShift.sections.newBehaviorPresented')}
      width="sm"
      footerInnerClassName="gap-3"
      footer={
        step === 'describe' ? (
          <>
            <Button
              type="button"
              variant="outline"
              title={t('common:buttons.cancel')}
              onClick={resetAndClose}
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
              onClick={() => void handleSubmitDescription()}
              className="w-full rounded-10px font-medium!"
              parentClassName="w-1/2"
            />
          </>
        ) : (
          <>
            <Button
              type="button"
              variant="outline"
              title={t('newShift.sections.newBehaviorPresentedNo', {
                defaultValue: 'No'
              })}
              onClick={() => handleIncidentChoice(false)}
              className="w-full rounded-10px font-medium!"
              parentClassName="w-1/2"
            />
            <Button
              type="button"
              variant="filled"
              title={t('newShift.sections.newBehaviorPresentedYes', {
                defaultValue: 'Yes'
              })}
              onClick={() => handleIncidentChoice(true)}
              className="w-full rounded-10px font-medium!"
              parentClassName="w-1/2"
            />
          </>
        )
      }
    >
      {step === 'describe' ? (
        <VoiceTextField
          id="new-behavior-presented-description"
          name="newBehaviorDescription"
          label={t('newShift.sections.newBehaviorPresentedPrompt')}
          placeholder={t('newShift.sections.newBehaviorPresentedPlaceholder')}
          value={description}
          onChange={setDescription}
          onKeyDown={handleDescriptionKeyDown}
          isRequired
          rows={5}
        />
      ) : (
        <p className="text-sm text-text-secondary">
          {t('newShift.sections.newBehaviorPresentedFollowUp')}
        </p>
      )}
    </Modal>
  );
};

export default NewBehaviorPresentedModal;
