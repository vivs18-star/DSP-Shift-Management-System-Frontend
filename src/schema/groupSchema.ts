import { validationRules } from '@helper/validation';
import * as yup from 'yup';

export const GroupSchema = yup.object({
  name: validationRules
    .string({
      fieldName: 'Group Name',
      isRequired: true,
      isTrim: true
    })
    .min(2, 'Group name must be at least 2 characters long')
    .max(100, 'Group name must not exceed 100 characters'),
  description: validationRules.string({
    fieldName: 'Description',
    isRequired: false,
    isTrim: true
  }),
  status: validationRules.string({
    fieldName: 'Status',
    isRequired: true,
    isTrim: true
  }),
  memberIds: yup
    .array()
    .of(yup.string().defined())
    .required('At least two members are required')
    .when('$isCreate', {
      is: true,
      then: (schema) => schema.min(2, 'At least two members are required'),
      otherwise: (schema) => schema.min(0)
    })
});

export type GroupSchemaType = yup.InferType<typeof GroupSchema>;
