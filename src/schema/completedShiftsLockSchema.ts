import { COMPLETED_SHIFTS_LOCK_UNITS } from '@constant/index';
import * as yup from 'yup';

const unitValues = COMPLETED_SHIFTS_LOCK_UNITS.map((u) => u.value);

export const CompletedShiftsLockSchema = yup.object().shape({
  completedShiftsLockValue: yup
    .number()
    .typeError('Enter a numeric value')
    .required('Lock timer value is required')
    .positive('Value must be greater than 0')
    .integer('Decimals are not allowed'),
  completedShiftsLockUnit: yup
    .string()
    .oneOf(unitValues, 'Select a valid unit')
    .required('Unit is required')
});

export type CompletedShiftsLockSchemaType = yup.InferType<
  typeof CompletedShiftsLockSchema
>;
