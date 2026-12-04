import * as yup from 'yup';

import {
  DEVELOPER_APPLICATION_DESCRIPTION_MAX_LENGTH,
  DEVELOPER_APPLICATION_NAME_MAX_LENGTH
} from '@/features/admin/DeveloperApplications/utils';

/** Error messages are translation keys in the `developerApplications` namespace. */
export const DeveloperApplicationSchema = yup.object({
  name: yup
    .string()
    .trim()
    .required('form.nameRequired')
    .max(DEVELOPER_APPLICATION_NAME_MAX_LENGTH, 'form.nameTooLong'),
  description: yup
    .string()
    .trim()
    .max(DEVELOPER_APPLICATION_DESCRIPTION_MAX_LENGTH, 'form.descriptionTooLong')
    .optional()
});

export type DeveloperApplicationSchemaType = yup.InferType<
  typeof DeveloperApplicationSchema
>;
