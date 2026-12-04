import { validationRules } from '@helper/validation';
import * as yup from 'yup';

export const AnnouncementSchema = yup.object({
  title: validationRules
    .string({
      fieldName: 'Title',
      isRequired: true,
      isTrim: true
    })
    .max(200, 'Title must not exceed 200 characters'),
  body: validationRules.string({
    fieldName: 'Message',
    isRequired: true,
    isTrim: true
  }),
  priority: validationRules.string({
    fieldName: 'Priority',
    isRequired: true,
    isTrim: true
  }),
  requireAcknowledgement: yup.boolean().default(false),
  expiresAt: yup
    .string()
    .nullable()
    .optional()
    .transform((value) => (value === '' ? null : value))
});

export type AnnouncementSchemaType = yup.InferType<typeof AnnouncementSchema>;
