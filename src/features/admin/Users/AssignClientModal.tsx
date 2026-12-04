import { useEffect, useState } from 'react';

import { useGetPatientList } from '@api/patient';
import { userRepository } from '@api/repositories/user';
import { useGetDSPClients } from '@api/user';
import Button from '@lib/Common/Button';
import Modal from '@lib/Common/Modal';
import Select from '@lib/Common/Select';
import { useTranslation } from 'react-i18next';

export interface AssignClientModalProps {
  dspId: string;
  onClose: () => void;
  isOpen: boolean;
}

const AssignClientModal = ({
  dspId,
  onClose,
  isOpen
}: AssignClientModalProps) => {
  const { t } = useTranslation(['users', 'common']);
  const { data: Patients } = useGetPatientList({ optionsOnly: true });
  const { data: dspClients } = useGetDSPClients(dspId, isOpen);
  const [selectedClient, setSelectedClient] = useState<string[]>([]);

  useEffect(() => {
    if (dspClients) {
      setSelectedClient(dspClients?.clientIds || []);
    }
  }, [dspClients]);

  const patientOptions = Patients?.map((patient) => ({
    value: patient?.id || '',
    label: `${patient?.firstName || ''} ${patient?.lastName || ''}`
  }));

  const selectedOption =
    patientOptions?.filter((opt) => selectedClient?.includes(opt.value)) || [];

  const handleOnSubmit = async () => {
    const assignClientDTO = {
      dspId,
      clientIds: selectedClient
    };
    await userRepository.assignClient(assignClientDTO);
    onClose();
  };
  return (
    <Modal
      title={t('modals.assignClient.title')}
      onClose={onClose}
      isOpen={isOpen}
      width="sm"
      id="Assign-client-modal"
      footerInnerClassName="gap-5"
      footer={
        <>
          <Button
            variant="outline"
            title={t('common:buttons.cancel')}
            onClick={onClose}
            className="w-full rounded-10px font-semibold! px-6"
          />
          <Button
            type="submit"
            variant="filled"
            onClick={handleOnSubmit}
            title={t('common:buttons.save')}
            className="w-full rounded-10px font-semibold! px-8"
          />
        </>
      }
    >
      <Select
        label={t('modals.assignClient.selectClient')}
        labelClassName="text-base!"
        placeholder={t('modals.assignClient.selectClientsPlaceholder')}
        portalRootId="Assign-client-modal"
        isMulti={true}
        options={patientOptions}
        value={selectedOption}
        onChange={(value) => {
          const selected = Array.isArray(value) ? value : [];
          setSelectedClient(selected.map((opt) => opt.value));
        }}
      />
    </Modal>
  );
};

export default AssignClientModal;
