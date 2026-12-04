import { useCallback, useEffect, useMemo, useState } from 'react';

import { USER_ROLE } from '@api/types/user.dto';
import useHandlePatientOptions from '@features/Caregiver/NewShift/hooks/useHandlePatient';
import {
  filterRegularClientOptions,
  findUnityAdminClientId,
  UNITY_ADMIN_CLIENT_LABEL
} from '@features/Caregiver/shared/unityAdminClient';
import AddressAutocompleteInput from '@lib/Common/AddressAutocomplete';
import Button from '@lib/Common/Button';
import InputField from '@lib/Common/Input';
import Modal from '@lib/Common/Modal';
import { currentUser } from '@redux/ducks/user';
import { useAppSelector } from '@redux/hooks';
import clsx from 'clsx';
import { useTranslation } from 'react-i18next';

import type { ClockInWizardResult } from '@features/Caregiver/shared/ClockInWizardModal';

type WizardStep = 'clients' | 'confirm-address';

type AddTimeEntryWizardModalProps = {
  isOpen: boolean;
  onClose: () => void;
  onComplete: (result: ClockInWizardResult) => void;
};

function resolveClientAddress(
  client: { address?: string } | null | undefined,
  unityAdmin: boolean,
  unityAdminFallback: string
): string {
  const trimmed = client?.address?.trim();
  if (trimmed) return trimmed;
  if (unityAdmin) return unityAdminFallback;
  return '';
}

export default function AddTimeEntryWizardModal({
  isOpen,
  onClose,
  onComplete
}: AddTimeEntryWizardModalProps) {
  const { t } = useTranslation('dsp');
  const authUser = useAppSelector(currentUser);
  const isDsp = authUser?.role?.slug === USER_ROLE.DSP;
  const { patientOptions, isLoading } = useHandlePatientOptions({
    enabled: isOpen && isDsp
  });
  const [step, setStep] = useState<WizardStep>('clients');
  const [selectedClientId, setSelectedClientId] = useState<string | null>(null);
  const [isUnityAdmin, setIsUnityAdmin] = useState(false);
  const [resolvedAddress, setResolvedAddress] = useState('');
  const [search, setSearch] = useState('');
  const isOnline = typeof navigator !== 'undefined' ? navigator.onLine : true;

  const regularClientOptions = useMemo(
    () => filterRegularClientOptions(patientOptions),
    [patientOptions]
  );

  const filteredClients = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return regularClientOptions;
    return regularClientOptions.filter((opt) =>
      opt.label.toLowerCase().includes(q)
    );
  }, [regularClientOptions, search]);

  const reset = useCallback(() => {
    setStep('clients');
    setSelectedClientId(null);
    setIsUnityAdmin(false);
    setResolvedAddress('');
    setSearch('');
  }, []);

  useEffect(() => {
    if (!isOpen) {
      reset();
    }
  }, [isOpen, reset]);

  const beginClientLocation = (clientId: string, unityAdmin: boolean) => {
    const client = patientOptions.find((opt) => opt.value === clientId);
    const clientAddress = resolveClientAddress(
      client,
      unityAdmin,
      t('clockInWizard.unityAdminAddress', {
        defaultValue: 'Unity Administrative Office'
      })
    );

    setSelectedClientId(clientId);
    setIsUnityAdmin(unityAdmin);
    setResolvedAddress(clientAddress);
    setStep('confirm-address');
  };

  const handleSelectClient = (clientId: string) => {
    beginClientLocation(clientId, false);
  };

  const handleSelectUnityAdmin = () => {
    const unityId = findUnityAdminClientId(patientOptions);
    if (!unityId) {
      return;
    }
    beginClientLocation(unityId, true);
  };

  const finishWithAddress = (address: string) => {
    if (!selectedClientId || !address.trim()) return;
    onComplete({
      clientId: selectedClientId,
      address: address.trim(),
      isUnityAdmin
    });
  };

  const title = useMemo(() => {
    switch (step) {
      case 'clients':
        return t('timeEntry.selectClientTitle', {
          defaultValue: 'Select a client'
        });
      case 'confirm-address':
        return t('timeEntry.confirmLocationTitle', {
          defaultValue: 'Confirm location'
        });
      default:
        return t('timeEntry.addTimeEntry', { defaultValue: 'Add Time Entry' });
    }
  }, [step, t]);

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={title}
      width="sm"
      className="rounded-20px"
    >
      <div className="flex flex-col gap-4">
        {step === 'clients' && (
          <>
            <p className="text-sm text-muted-foreground">
              {t('timeEntry.selectClientHint', {
                defaultValue:
                  'Choose the client and location for this shift entry.'
              })}
            </p>
            <InputField
              label={t('clockInWizard.searchClients', {
                defaultValue: 'Search clients'
              })}
              name="clientSearch"
              type="text"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
            />
            <div className="max-h-[320px] overflow-y-auto rounded-xl border border-border">
              {isLoading ? (
                <div className="p-4 text-sm text-muted-foreground">
                  {t('clockInWizard.loadingClients', {
                    defaultValue: 'Loading clients…'
                  })}
                </div>
              ) : filteredClients.length === 0 ? (
                <div className="p-4 text-sm text-muted-foreground">
                  {t('clockInWizard.noClients', {
                    defaultValue: 'No clients found'
                  })}
                </div>
              ) : (
                filteredClients.map((client) => (
                  <button
                    key={client.value}
                    type="button"
                    onClick={() => handleSelectClient(client.value)}
                    className={clsx(
                      'flex w-full cursor-pointer flex-col items-start gap-0.5 border-b border-border px-4 py-3 text-left hover:bg-muted/40',
                      selectedClientId === client.value && 'bg-dsp-brand/5'
                    )}
                  >
                    <span className="text-sm font-semibold text-foreground">
                      {client.label}
                    </span>
                    {client.address ? (
                      <span className="line-clamp-1 text-xs text-muted-foreground">
                        {client.address}
                      </span>
                    ) : null}
                  </button>
                ))
              )}
            </div>
            <button
              type="button"
              onClick={handleSelectUnityAdmin}
              className="cursor-pointer rounded-xl border border-dashed border-dsp-brand/50 bg-dsp-brand/5 px-4 py-3 text-left text-sm font-semibold text-dsp-brand hover:bg-dsp-brand/10"
            >
              {UNITY_ADMIN_CLIENT_LABEL}
            </button>
            <Button
              variant="outline"
              title={t('common:buttons.cancel', { defaultValue: 'Cancel' })}
              onClick={onClose}
              className="w-full"
            />
          </>
        )}

        {step === 'confirm-address' && (
          <>
            <p className="text-sm text-muted-foreground">
              {t('timeEntry.clientLocationBody', {
                defaultValue:
                  "The client's address is shown below. Edit it if this visit took place somewhere else."
              })}
            </p>
            {isOnline ? (
              <AddressAutocompleteInput
                label={t('clockInWizard.addressLabel', {
                  defaultValue: 'Address'
                })}
                value={resolvedAddress}
                onChange={setResolvedAddress}
                placeholder={t('newShift.addressPlaceholder')}
                isRequired
              />
            ) : (
              <InputField
                label={t('clockInWizard.addressLabel', {
                  defaultValue: 'Address'
                })}
                name="timeEntryAddress"
                type="text"
                value={resolvedAddress}
                onChange={(event) => setResolvedAddress(event.target.value)}
                placeholder={t('newShift.addressPlaceholder')}
                isRequired
              />
            )}
            <div className="flex gap-3">
              <Button
                variant="outline"
                title={t('common:buttons.back', { defaultValue: 'Back' })}
                onClick={() => setStep('clients')}
                parentClassName="flex-1"
                className="w-full"
              />
              <Button
                variant="filled"
                title={t('clockInWizard.continue', {
                  defaultValue: 'Continue'
                })}
                isDisabled={!resolvedAddress.trim()}
                onClick={() => finishWithAddress(resolvedAddress)}
                parentClassName="flex-1"
                className="w-full"
              />
            </div>
          </>
        )}
      </div>
    </Modal>
  );
}
