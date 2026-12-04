import { COORDINATOR_TYPES } from '@api/types/careCoordinator.dto';
import {
  CARE_COORDINATOR_PHONE_DUPLICATE_MESSAGE,
  uniqueCareCoordinatorPhoneYupTest
} from '@helper/entityPhoneValidation';
import { validationRules } from '@helper/validation';
import * as yup from 'yup';

import { requiredAddressFields } from '@/schema/userSchema';

export const createCareCoordinatorFormSchema = (
  excludeCareCoordinatorId?: string | (() => string | undefined)
) =>
  yup.object().shape({
    firstName: yup.string().required('First Name is required'),
    lastName: yup.string().required('Last Name is required'),
    email: validationRules.email({
      fieldName: 'Email',
      isRequired: true,
      isTrim: true
    }),
    phone: validationRules
      .usPhone({
        fieldName: 'Phone Number',
        isRequired: true
      })
      .test(
        'unique-care-coordinator-phone',
        CARE_COORDINATOR_PHONE_DUPLICATE_MESSAGE,
        uniqueCareCoordinatorPhoneYupTest({ excludeCareCoordinatorId })
      ),
    type: yup
      .string()
      .oneOf([...COORDINATOR_TYPES], 'Type is required')
      .required('Type is required'),
    clientIds: yup.array().of(yup.string().defined()).default([]),
    ...requiredAddressFields
  });

export const CareCoordinatorFormSchema = createCareCoordinatorFormSchema();

export type CareCoordinatorFormValues = {
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  type: string;
  clientIds: string[];
  address: string;
  city: string;
  zipCode: string;
  state: string;
  county: string;
  _locationCountyRequired?: boolean;
};
