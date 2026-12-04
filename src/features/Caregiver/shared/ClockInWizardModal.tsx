import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

import { blackoutTimeRepository } from '@api/repositories/blackoutTime';
import { USER_ROLE } from '@api/types/user.dto';
import { getReverseGeoLocation } from '@api/utils/getReverseGeoLocation';
import useHandlePatientOptions from '@features/Caregiver/NewShift/hooks/useHandlePatient';
import {
  getCurrentPositionOrThrow,
  LocationGateError,
  LOCATION_GATE_POSITION_OPTIONS,
  locationGateMessageKey,
  queryGeolocationPermissionState,
  type GeolocationPermissionState,
  type LocationCoords
} from '@features/Caregiver/NewShift/services/location.service';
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

export { UNITY_ADMIN_CLIENT_LABEL } from '@features/Caregiver/shared/unityAdminClient';

export type ClockInWizardResult = {
  clientId: string;
  address: string;
  latitude?: number;
  longitude?: number;
  gpsAccuracy?: number;
  isUnityAdmin: boolean;
};

export type ClockInWizardBlackoutRequired = {
  blackoutId: string;
  reason: string;
  clientId: string;
};

type WizardStep =
  | 'permission'
  | 'clients'
  | 'locating'
  | 'confirm-address'
  | 'manual-address';

type ClockInWizardModalProps = {
  isOpen: boolean;
  onClose: () => void;
  onComplete: (result: ClockInWizardResult) => void;
  /**
   * Fired when the selected client is in an active blackout without an approved
   * exception. Location must not start until the DSP requests an exception and
   * an admin approves it (then they select the client again).
   */
  onBlackoutRequired?: (details: ClockInWizardBlackoutRequired) => void;
  /** Optional preselected client when Clock In was started from a client card. */
  initialClientId?: string;
};

export default function ClockInWizardModal({
  isOpen,
  onClose,
  onComplete,
  onBlackoutRequired,
  initialClientId
}: ClockInWizardModalProps) {
  const { t } = useTranslation('dsp');
  const authUser = useAppSelector(currentUser);
  const isDsp = authUser?.role?.slug === USER_ROLE.DSP;
  const { patientOptions, isLoading } = useHandlePatientOptions({
    enabled: isOpen && isDsp
  });
  const [step, setStep] = useState<WizardStep>('permission');
  const [permissionError, setPermissionError] = useState<string | null>(null);
  const [permissionState, setPermissionState] =
    useState<GeolocationPermissionState>('unknown');
  const [isBusy, setIsBusy] = useState(false);
  const [selectedClientId, setSelectedClientId] = useState<string | null>(
    initialClientId ?? null
  );
  const [isUnityAdmin, setIsUnityAdmin] = useState(false);
  const [coords, setCoords] = useState<LocationCoords | null>(null);
  const [resolvedAddress, setResolvedAddress] = useState('');
  const [manualAddress, setManualAddress] = useState('');
  const [search, setSearch] = useState('');
  const locationGateAttemptRef = useRef(0);

  const selectedClient = useMemo(
    () => patientOptions.find((opt) => opt.value === selectedClientId) ?? null,
    [patientOptions, selectedClientId]
  );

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
    locationGateAttemptRef.current += 1;
    setStep('permission');
    setPermissionError(null);
    setPermissionState('unknown');
    setIsBusy(false);
    setSelectedClientId(initialClientId ?? null);
    setIsUnityAdmin(false);
    setCoords(null);
    setResolvedAddress('');
    setManualAddress('');
    setSearch('');
  }, [initialClientId]);

  const attemptLocationGate = useCallback(
    async (options?: { fromUserRetry?: boolean }) => {
      const attemptId = ++locationGateAttemptRef.current;
      setIsBusy(true);
      setPermissionError(null);
      try {
        const currentPermission = await queryGeolocationPermissionState();
        if (attemptId !== locationGateAttemptRef.current) return;
        setPermissionState(currentPermission);

        // Hard browser block: getCurrentPosition will not show a prompt again.
        if (currentPermission === 'denied') {
          setPermissionError(
            options?.fromUserRetry
              ? t('clockInWizard.locationBlockedStillDenied', {
                  defaultValue:
                    'Location is still blocked. After allowing it in the address bar, try again.'
                })
              : null
          );
          setStep('permission');
          return;
        }

        // Permission already granted — do not wait on a GPS fix here. Desktop
        // Chrome often hangs on high-accuracy getCurrentPosition even when
        // Allow is set; the locate step after client pick fetches coords.
        if (currentPermission === 'granted') {
          setStep('clients');
          return;
        }

        await getCurrentPositionOrThrow(
          undefined,
          LOCATION_GATE_POSITION_OPTIONS
        );
        if (attemptId !== locationGateAttemptRef.current) return;
        setPermissionState('granted');
        setStep('clients');
      } catch (err) {
        if (attemptId !== locationGateAttemptRef.current) return;
        const nextPermission = await queryGeolocationPermissionState();
        if (attemptId !== locationGateAttemptRef.current) return;
        setPermissionState(
          nextPermission === 'unknown' &&
            err instanceof LocationGateError &&
            err.reason === 'PERMISSION_DENIED'
            ? 'denied'
            : nextPermission
        );
        setPermissionError(t(locationGateMessageKey(err)));
        setStep('permission');
      } finally {
        if (attemptId === locationGateAttemptRef.current) {
          setIsBusy(false);
        }
      }
    },
    [t]
  );

  useEffect(() => {
    if (!isOpen) {
      reset();
      return;
    }
    setSelectedClientId(initialClientId ?? null);
    void attemptLocationGate();
  }, [isOpen]);

  // If the user flips Location to Allow in the address bar while this dialog
  // is open, continue automatically without another click.
  useEffect(() => {
    if (!isOpen || step !== 'permission') return;
    if (typeof navigator === 'undefined' || !navigator.permissions?.query) {
      return;
    }

    let cancelled = false;
    let status: PermissionStatus | null = null;

    const onChange = () => {
      if (cancelled || !status) return;
      setPermissionState(
        status.state === 'granted' ||
          status.state === 'prompt' ||
          status.state === 'denied'
          ? status.state
          : 'unknown'
      );
      if (status.state === 'granted') {
        void attemptLocationGate();
      }
    };

    void navigator.permissions
      .query({ name: 'geolocation' as PermissionName })
      .then((result) => {
        if (cancelled) return;
        status = result;
        status.addEventListener('change', onChange);
      })
      .catch(() => undefined);

    return () => {
      cancelled = true;
      status?.removeEventListener('change', onChange);
    };
  }, [attemptLocationGate, isOpen, step]);

  const beginLocate = async (clientId: string, unityAdmin: boolean) => {
    setSelectedClientId(clientId);
    setIsUnityAdmin(unityAdmin);
    setIsBusy(true);
    setPermissionError(null);

    // Blackout gate runs right after client pick — before any location work.
    // After admin approval, this check returns hasApprovedException and we continue.
    if (navigator.onLine) {
      try {
        const check = await blackoutTimeRepository.check(clientId);
        if (
          check?.inBlackout &&
          !check.hasApprovedException &&
          check.blackoutId
        ) {
          onBlackoutRequired?.({
            blackoutId: check.blackoutId,
            reason: check.reason ?? 'Blackout',
            clientId
          });
          setStep('clients');
          setIsBusy(false);
          return;
        }
      } catch {
        // Check failed — still enforce on server create; continue to location.
      }
    }

    setStep('locating');

    const client = patientOptions.find((opt) => opt.value === clientId);
    const clientAddress =
      client?.address?.trim() ||
      (unityAdmin
        ? t('clockInWizard.unityAdminAddress', {
            defaultValue: 'Unity Administrative Office'
          })
        : '');

    try {
      const position = await getCurrentPositionOrThrow(undefined, {
        enableHighAccuracy: true,
        timeout: 15000,
        maximumAge: 0
      });
      setCoords(position);

      // Prefer DSP device location; fall back to the selected client's address.
      let deviceAddress = '';
      try {
        deviceAddress = String(
          (await getReverseGeoLocation(
            position.latitude,
            position.longitude
          )) ?? ''
        ).trim();
      } catch {
        deviceAddress = '';
      }

      setResolvedAddress(deviceAddress || clientAddress);
      setStep('confirm-address');
    } catch {
      setCoords(null);
      // Locate failed — confirm against the client's address (Yes/No).
      setResolvedAddress(clientAddress);
      setStep('confirm-address');
    } finally {
      setIsBusy(false);
    }
  };

  const handleSelectClient = (clientId: string) => {
    void beginLocate(clientId, false);
  };

  const handleSelectUnityAdmin = () => {
    const unityId = findUnityAdminClientId(patientOptions);
    if (!unityId) {
      setPermissionError(
        t('clockInWizard.unityAdminMissing', {
          defaultValue:
            'No "Unity Admin" client is assigned to you yet. Ask an admin to run the latest migration or assign the Unity Admin client, then try again.'
        })
      );
      return;
    }
    void beginLocate(unityId, true);
  };

  const finishWithAddress = (address: string) => {
    if (!selectedClientId || !address.trim()) return;
    onComplete({
      clientId: selectedClientId,
      address: address.trim(),
      latitude: coords?.latitude,
      longitude: coords?.longitude,
      gpsAccuracy: coords?.accuracy,
      isUnityAdmin
    });
  };

  const title = useMemo(() => {
    switch (step) {
      case 'permission':
        return t('clockInWizard.permissionTitle', {
          defaultValue: 'Enable location'
        });
      case 'clients':
        return t('clockInWizard.clientsTitle', {
          defaultValue: 'Select a client'
        });
      case 'locating':
        return t('clockInWizard.locatingTitle', {
          defaultValue: 'Attempting to establish location'
        });
      case 'confirm-address':
        return coords
          ? t('clockInWizard.confirmLocationTitle', {
              defaultValue: 'Confirm your location'
            })
          : t('clockInWizard.unableToLocateTitle', {
              defaultValue: 'Unable to locate you'
            });
      case 'manual-address':
        return t('clockInWizard.enterAddressTitle', {
          defaultValue: 'Please enter an address'
        });
      default:
        return t('myShift.clockIn');
    }
  }, [coords, step, t]);

  return (
    <Modal
      isOpen={isOpen}
      onClose={isBusy ? () => undefined : onClose}
      title={title}
      width="sm"
      className="rounded-20px"
    >
      <div className="flex flex-col gap-4">
        {step === 'permission' && (
          <>
            {permissionState === 'denied' ? (
              <div className="space-y-3 rounded-xl border border-border bg-muted/40 p-4">
                <p className="text-sm font-medium text-foreground">
                  {t('clockInWizard.locationBlocked', {
                    defaultValue:
                      'Location is blocked for this site in your browser. Sites cannot turn it back on for you.'
                  })}
                </p>
                <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                  {t('clockInWizard.locationBlockedStepsTitle', {
                    defaultValue: 'Turn it back on:'
                  })}
                </p>
                <ol className="list-decimal space-y-1.5 pl-5 text-sm text-muted-foreground">
                  <li>
                    {t('clockInWizard.locationBlockedStep1', {
                      defaultValue:
                        'Click the location or lock icon in the address bar (near the URL).'
                    })}
                  </li>
                  <li>
                    {t('clockInWizard.locationBlockedStep2', {
                      defaultValue: 'Set Location to Allow for this site.'
                    })}
                  </li>
                  <li>
                    {t('clockInWizard.locationBlockedStep3', {
                      defaultValue:
                        "Return here and tap “I've allowed it — Try again”."
                    })}
                  </li>
                </ol>
                {permissionError ? (
                  <p className="text-xs text-destructive">{permissionError}</p>
                ) : null}
              </div>
            ) : (
              <p className="text-sm text-muted-foreground">
                {permissionError ||
                  t('clockInWizard.permissionBody', {
                    defaultValue:
                      'Location must be turned on to clock in. We will try to request permission again.'
                  })}
              </p>
            )}
            <div className="flex gap-3">
              <Button
                variant="outline"
                title={t('common:buttons.cancel', { defaultValue: 'Cancel' })}
                onClick={onClose}
                parentClassName="flex-1"
                className="w-full"
              />
              <Button
                variant="filled"
                title={
                  permissionState === 'denied'
                    ? t('clockInWizard.tryAgainAfterAllow', {
                        defaultValue: "I've allowed it — Try again"
                      })
                    : t('clockInWizard.tryAgain', {
                        defaultValue: 'Enable location'
                      })
                }
                isLoading={isBusy}
                onClick={() =>
                  void attemptLocationGate({ fromUserRetry: true })
                }
                parentClassName="flex-1"
                className="w-full"
              />
            </div>
          </>
        )}

        {step === 'clients' && (
          <>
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
              {isBusy ? (
                <div className="flex flex-col items-center gap-2 p-6">
                  <div className="size-8 animate-spin rounded-full border-2 border-dsp-brand border-t-transparent" />
                  <p className="text-sm text-muted-foreground">
                    {t('clockInWizard.checkingBlackout', {
                      defaultValue: 'Checking blackout…'
                    })}
                  </p>
                </div>
              ) : isLoading && filteredClients.length === 0 ? (
                <div className="p-4 text-sm text-muted-foreground">
                  {t('clockInWizard.loadingClients', {
                    defaultValue: 'Loading clients…'
                  })}
                </div>
              ) : filteredClients.length === 0 ? (
                <div className="p-4 text-sm text-muted-foreground">
                  {!navigator.onLine
                    ? t('clockInWizard.noClientsOffline', {
                        defaultValue:
                          'No saved clients on this device. Connect once so your clients can load, then you can clock in offline.'
                      })
                    : t('clockInWizard.noClients', {
                        defaultValue: 'No clients found'
                      })}
                </div>
              ) : (
                filteredClients.map((client) => (
                  <button
                    key={client.value}
                    type="button"
                    disabled={isBusy}
                    onClick={() => handleSelectClient(client.value)}
                    className={clsx(
                      'flex w-full cursor-pointer flex-col items-start gap-0.5 border-b border-border px-4 py-3 text-left hover:bg-muted/40 disabled:cursor-not-allowed',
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
              disabled={isBusy}
              onClick={handleSelectUnityAdmin}
              className="cursor-pointer rounded-xl border border-dashed border-dsp-brand/50 bg-dsp-brand/5 px-4 py-3 text-left text-sm font-semibold text-dsp-brand hover:bg-dsp-brand/10 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {UNITY_ADMIN_CLIENT_LABEL}
            </button>
            {permissionError ? (
              <p className="text-xs text-destructive">{permissionError}</p>
            ) : null}
            <Button
              variant="outline"
              title={t('common:buttons.cancel', { defaultValue: 'Cancel' })}
              onClick={onClose}
              className="w-full"
            />
          </>
        )}

        {step === 'locating' && (
          <div className="flex flex-col items-center gap-3 py-8">
            <div className="size-10 animate-spin rounded-full border-2 border-dsp-brand border-t-transparent" />
            <p className="text-sm text-muted-foreground">
              {t('clockInWizard.locatingBody', {
                defaultValue: 'Attempting to establish location…'
              })}
            </p>
          </div>
        )}

        {step === 'confirm-address' && (
          <>
            <p className="text-sm text-muted-foreground">
              {coords
                ? t('clockInWizard.confirmLocationBody', {
                    defaultValue:
                      'Location found. Confirm or edit the address before continuing.'
                  })
                : t('clockInWizard.unableToLocateBody', {
                    address:
                      resolvedAddress ||
                      selectedClient?.label ||
                      UNITY_ADMIN_CLIENT_LABEL,
                    defaultValue: `Unable to locate you. Please confirm you're at ${
                      resolvedAddress ||
                      selectedClient?.label ||
                      UNITY_ADMIN_CLIENT_LABEL
                    }.`
                  })}
            </p>
            <AddressAutocompleteInput
              label={t('clockInWizard.addressLabel', {
                defaultValue: 'Address'
              })}
              value={resolvedAddress}
              onChange={setResolvedAddress}
              placeholder={t('newShift.addressPlaceholder')}
              isRequired
            />
            <div className="flex gap-3">
              {coords ? (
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
              ) : (
                <>
                  <Button
                    variant="outline"
                    title={t('clockInWizard.no', { defaultValue: 'No' })}
                    onClick={() => {
                      setManualAddress('');
                      setStep('manual-address');
                    }}
                    parentClassName="flex-1"
                    className="w-full"
                  />
                  <Button
                    variant="filled"
                    title={t('clockInWizard.yes', { defaultValue: 'Yes' })}
                    isDisabled={!resolvedAddress.trim()}
                    onClick={() => finishWithAddress(resolvedAddress)}
                    parentClassName="flex-1"
                    className="w-full"
                  />
                </>
              )}
            </div>
          </>
        )}

        {step === 'manual-address' && (
          <>
            <AddressAutocompleteInput
              label={t('clockInWizard.enterAddressLabel', {
                defaultValue: 'Please enter an address'
              })}
              value={manualAddress}
              onChange={setManualAddress}
              placeholder={t('newShift.addressPlaceholder')}
              isRequired
            />
            <div className="flex gap-3">
              <Button
                variant="outline"
                title={t('common:buttons.back', { defaultValue: 'Back' })}
                onClick={() => setStep('confirm-address')}
                parentClassName="flex-1"
                className="w-full"
              />
              <Button
                variant="filled"
                title={t('clockInWizard.continue', {
                  defaultValue: 'Continue'
                })}
                isDisabled={!manualAddress.trim()}
                onClick={() => finishWithAddress(manualAddress)}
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
