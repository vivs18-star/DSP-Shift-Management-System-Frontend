import { validationRules } from '@helper/validation';
import * as yup from 'yup';

export const tagFormSchema = yup.object({
  label: validationRules.string({
    fieldName: 'Tag name',
    isRequired: true,
    isTrim: true
  }),
  expirationDays: yup
    .string()
    .defined()
    .test(
      'valid-expiration',
      'Expiration must be a positive number of days, or empty',
      (value) => {
        if (!value || value.trim() === '') return true;
        const parsed = Number.parseInt(value.trim(), 10);
        return Number.isFinite(parsed) && parsed >= 1;
      }
    ),
  roleIds: yup
    .array()
    .of(yup.string().defined())
    .min(1, 'At least one role is required')
});

export type TagFormSchemaType = yup.InferType<typeof tagFormSchema>;
