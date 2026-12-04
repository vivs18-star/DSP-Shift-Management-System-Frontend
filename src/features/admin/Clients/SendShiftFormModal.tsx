import { useEffect, useMemo, useState } from 'react';

import { useSendShiftForm } from '@api/patient';
import { handleAxiosError, showToast } from '@helper/index';
import Button from '@lib/Common/Button';
import Modal from '@lib/Common/Modal';
import clsx from 'clsx';
import { useTranslation } from 'react-i18next';

import {
  mapCaregiverPatientsToChipItems,
  type CaregiverPatientRow
} from './mapCaregiverPatientsToChipItems';

type SendShiftFormModalProps = {
  isOpen: boolean;
  onClose: () => void;
  clientId: string;
  clientName?: string;
  caregiverPatients?: CaregiverPatientRow[];
};

const SendShiftFormModal = ({
  isOpen,
  onClose,
  clientId,
  clientName,
  caregiverPatients
}: SendShiftFormModalProps) => {
  const { t } = useTranslation('clients');
  const sendMutation = useSendShiftForm(clientId);
  const [selectedDspIds, setSelectedDspIds] = useState<string[]>([]);

  const dspOptions = useMemo(
    () => mapCaregiverPatientsToChipItems(caregiverPatients),
    [caregiverPatients]
  );

  useEffect(() => {
    if (!isOpen) return;
    setSelectedDspIds([]);
  }, [isOpen, clientId]);

  const toggleDsp = (dspId: string) => {
    setSelectedDspIds((prev) =>
      prev.includes(dspId)
        ? prev.filter((id) => id !== dspId)
        : [...prev, dspId]
    );
  };

  const handleSend = async () => {
    if (selectedDspIds.length === 0) return;

    try {
      const response = await sendMutation.mutateAsync({
        dspIds: selectedDspIds
      });
      showToast(
        response?.data?.message ?? t('shiftForm.sendSuccess'),
        'SUCCESS'
      );
      onClose();
    } catch (error) {
      handleAxiosError(error);
    }
  };

  const title = clientName
    ? t('shiftForm.titleWithClient', { clientName })
    : t('shiftForm.title');

  return (
    <Modal
      isOpen={isOpen}
      onClose={sendMutation.isPending ? () => undefined : onClose}
      title={title}
      width="md"
      footer={
        <div className="flex justify-end gap-3">
          <Button
            title={t('shiftForm.cancel')}
            variant="outline"
            onClick={onClose}
            isDisabled={sendMutation.isPending}
          />
          <Button
            title={t('shiftForm.send')}
            variant="filled"
            onClick={handleSend}
            isDisabled={selectedDspIds.length === 0 || sendMutation.isPending}
            isLoading={sendMutation.isPending}
          />
        </div>
      }
    >
      <div className="flex flex-col gap-4">
        <p className="text-sm text-muted-foreground">
          {t('shiftForm.description')}
        </p>

        {dspOptions.length === 0 ? (
          <p className="rounded-lg border border-border bg-muted/40 px-4 py-3 text-sm text-muted-foreground">
            {t('shiftForm.noDspsAssigned')}
          </p>
        ) : (
          <div className="flex flex-col gap-2">
            <span className="text-sm font-semibold text-foreground">
              {t('shiftForm.selectDsps')}
            </span>
            <ul className="flex flex-col gap-2 rounded-lg border border-border p-3">
              {dspOptions.map((dsp) => {
                const dspId = String(dsp.id);
                const checked = selectedDspIds.includes(dspId);
                return (
                  <li key={dspId}>
                    <label
                      className={clsx(
                        'flex cursor-pointer items-center gap-3 rounded-md px-2 py-2 transition-colors',
                        checked ? 'bg-primarybtn/10' : 'hover:bg-muted/60'
                      )}
                    >
                      <input
                        type="checkbox"
                        className="size-4 rounded border-border accent-primarybtn"
                        checked={checked}
                        onChange={() => toggleDsp(dspId)}
                        disabled={sendMutation.isPending}
                      />
                      <span className="text-sm text-foreground">
                        {dsp.label}
                      </span>
                    </label>
                  </li>
                );
              })}
            </ul>
          </div>
        )}
      </div>
    </Modal>
  );
};

export default SendShiftFormModal;
