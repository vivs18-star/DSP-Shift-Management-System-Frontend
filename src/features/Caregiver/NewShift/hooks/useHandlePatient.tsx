import { useEffect, useState } from 'react';

import { useGetPatientList } from '@api/patient';

import { secureDB } from '@/db/secureDataBase';
import { OptionTypeGlobal } from '@/types';

import {
  mergeCachedPatient,
  normalizePatientListPayload
} from './normalizePatientListPayload';

export interface PatientOption extends OptionTypeGlobal {
  address?: string;
}

export { mergeCachedPatient, normalizePatientListPayload };

function toOptions(
  patients: Array<{
    id?: string;
    firstName?: string;
    lastName?: string;
    address?: string;
  }>
): PatientOption[] {
  return patients
    .filter((item) => Boolean(item?.id))
    .map((item) => ({
      label: `${item.firstName || ''} ${item.lastName || ''}`.trim(),
      value: item.id as string,
      address: item.address || ''
    }));
}

export default function useHandlePatientOptions(options?: {
  enabled?: boolean;
}): {
  patientOptions: PatientOption[];
  isLoading: boolean;
} {
  const queryEnabled = options?.enabled !== false;
  const {
    data: patientListData,
    isLoading,
    isFetching
  } = useGetPatientList(
    {
      optionsOnly: true
    },
    { enabled: queryEnabled }
  );
  const [patientOptions, setPatientOptions] = useState<PatientOption[]>([]);
  const [cacheReady, setCacheReady] = useState(false);

  const readCachedOptions = async (): Promise<PatientOption[]> => {
    const cached = await secureDB.getAll('patients');
    return toOptions((cached || []) as Parameters<typeof toOptions>[0]);
  };

  // Saved clients from the last online sync. Shown immediately, including offline.
  useEffect(() => {
    if (!queryEnabled) return;
    let cancelled = false;

    const loadCache = async () => {
      try {
        const options = await readCachedOptions();
        if (!cancelled) setPatientOptions(options);
      } catch (error) {
        console.warn('Unable to read saved clients', error);
      } finally {
        if (!cancelled) setCacheReady(true);
      }
    };

    void loadCache();
    window.addEventListener('offline', loadCache);
    return () => {
      cancelled = true;
      window.removeEventListener('offline', loadCache);
    };
  }, [queryEnabled]);

  // Replace the list only when the server actually returns clients.
  useEffect(() => {
    if (!queryEnabled || !navigator.onLine || patientListData === undefined) {
      return;
    }
    let cancelled = false;

    const applyServerList = async () => {
      const patients = normalizePatientListPayload(patientListData);
      if (patients.length === 0) {
        try {
          const options = await readCachedOptions();
          if (!cancelled) setPatientOptions(options);
        } catch (error) {
          console.warn('Unable to read saved clients', error);
        }
        return;
      }

      for (const item of patients) {
        if (!item.id) continue;
        const existing = await secureDB.get<Record<string, unknown>>(
          'patients',
          item.id
        );
        await secureDB.put(
          'patients',
          mergeCachedPatient(existing, item as Record<string, unknown>),
          item.id
        );
      }
      if (!cancelled) setPatientOptions(toOptions(patients));
    };

    void applyServerList();
    return () => {
      cancelled = true;
    };
  }, [patientListData, queryEnabled]);

  return {
    patientOptions,
    isLoading:
      queryEnabled &&
      !cacheReady &&
      patientOptions.length === 0 &&
      (isLoading || isFetching)
  };
}
