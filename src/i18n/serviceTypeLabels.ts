import { SERVICE_TYPE } from '@constant/index';

import type { TFunction } from 'i18next';

export type ServiceTypeKey = keyof typeof SERVICE_TYPE;

export const getServiceTypeLabel = (
  serviceType: string | null | undefined,
  t: TFunction<'common'>
): string | null => {
  if (!serviceType) return null;
  const key = serviceType as ServiceTypeKey;
  if (key in SERVICE_TYPE) {
    return t(`serviceTypes.${key}`, {
      defaultValue: SERVICE_TYPE[key]
    });
  }
  return serviceType;
};

export const getServiceTypeOptions = (t: TFunction<'common'>) =>
  (Object.keys(SERVICE_TYPE) as ServiceTypeKey[]).map((key) => ({
    value: key,
    label: t(`serviceTypes.${key}`, { defaultValue: SERVICE_TYPE[key] })
  }));

export const getLockUnitLabel = (
  unit: string | null | undefined,
  t: TFunction<'common'>
): string => {
  if (!unit) return '';
  return t(`lockUnits.${unit as 'MINUTES' | 'HOURS' | 'DAYS'}`, {
    defaultValue: unit
  });
};
