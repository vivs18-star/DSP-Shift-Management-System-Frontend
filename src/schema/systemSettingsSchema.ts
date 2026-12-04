import { GEOFENCE_DISTANCE_UNITS } from '@constant/index';
import * as yup from 'yup';

const distanceUnits = GEOFENCE_DISTANCE_UNITS.map((u) => u.value);

export const SystemSettingsSchema = yup.object().shape({
  geofenceTolerance: yup
    .number()
    .typeError('Enter the geofence distance')
    .required('Please enter a geofence distance')
    .positive('Distance must be greater than 0'),
  geofenceToleranceUnit: yup
    .string()
    .oneOf(distanceUnits, 'Select Miles or Feet')
    .required('Select a distance unit'),
  geofenceSuggestionClockInCount: yup
    .number()
    .typeError('Enter the clock-in count threshold')
    .required('Please enter the clock-in count threshold')
    .integer('Count must be a whole number')
    .min(1, 'Count must be at least 1'),
  dataRetention: yup.number().required('Data Retention is required'),
  clockOutReminderDistanceValue: yup
    .number()
    .typeError('Enter the geofence distance')
    .required('Please enter a geofence distance')
    .positive('Distance must be greater than 0'),
  clockOutReminderDistanceUnit: yup
    .string()
    .oneOf(distanceUnits, 'Select Miles or Feet')
    .required('Select a distance unit'),
  clockOutReminderHours: yup
    .number()
    .typeError('Enter the hours threshold')
    .required('Please enter the hours threshold')
    .positive('Hours must be greater than 0'),
  mileageLowBalanceThreshold: yup
    .number()
    .typeError('Enter the low mileage threshold')
    .required('Please enter the low mileage threshold')
    .min(0, 'Threshold cannot be negative')
});

export type SystemSettingsSchemaType = yup.InferType<
  typeof SystemSettingsSchema
>;

export type OrganizationRulesSettingsTab = 'ORGANIZATIONAL' | 'DSP';
