import { USER_ROLE } from '@api/types/user.dto';
import { isFuture, isValidDate } from '@helper/dateUtils';
import {
  USER_PHONE_DUPLICATE_MESSAGE,
  uniqueUserPhoneYupTest
} from '@helper/entityPhoneValidation';
import { validationRules } from '@helper/validation';
import * as yup from 'yup';

const DATE_OF_BIRTH_FUTURE_MESSAGE = 'Date of birth cannot be in the future';
const DATE_OF_BIRTH_INVALID_MESSAGE = 'Enter a valid date of birth';

const isDspRoleValue = (role: unknown) =>
  String(role ?? '')
    .trim()
    .toUpperCase() === USER_ROLE.DSP;

/** Shared DOB field; rejects future and invalid dates. Required when `required: true`. */
export const dspDateOfBirthYup = (options?: { required?: boolean }) => {
  let schema = yup.string();
  schema = options?.required
    ? schema.required('Date of birth is required')
    : schema.optional();

  return schema
    .test('valid-dob', DATE_OF_BIRTH_INVALID_MESSAGE, (value) => {
      if (!value?.trim()) return !options?.required;
      return isValidDate(value.trim().slice(0, 10));
    })
    .test('dob-not-future', DATE_OF_BIRTH_FUTURE_MESSAGE, (value) => {
      if (!value?.trim()) return !options?.required;
      const dateKey = value.trim().slice(0, 10);
      if (!isValidDate(dateKey)) return true;
      return !isFuture(dateKey);
    });
};

export const dspGenderYup = (options?: { required?: boolean }) => {
  const base = yup
    .string()
    .oneOf(
      options?.required
        ? ['MALE', 'FEMALE', 'OTHER']
        : ['MALE', 'FEMALE', 'OTHER', ''],
      'Select a valid gender'
    );
  return options?.required
    ? base.required('Gender is required')
    : base.optional();
};

/**
 * Set from {@link StateCountyFields} when counties are loaded from the locations API.
 * Form-only. Do not copy this onto API payloads — the API rejects unknown body fields.
 */
export const LOCATION_COUNTY_REQUIRED_FIELD = '_locationCountyRequired';

export const locationCountyRequiredFieldSchema = {
  [LOCATION_COUNTY_REQUIRED_FIELD]: yup.boolean().optional()
};

/** County required when locations API reports counties for the selected state. */
export const countyWhenLocationApiHasCounties = yup
  .string()
  .when(LOCATION_COUNTY_REQUIRED_FIELD, {
    is: (required: boolean | undefined) => required === true,
    then: (schema) => schema.trim().required('County is required'),
    otherwise: (schema) => schema.trim().optional()
  });

export const familyAwareClientIdsSchema = () =>
  yup
    .array()
    .of(yup.string().defined())
    .when('role', {
      is: USER_ROLE.FAMILY,
      then: (schema) =>
        schema
          .min(1, 'Assigned client is required for Family role users')
          .max(1, 'Family role users can be assigned at most one client')
          .required(),
      otherwise: (schema) => schema.optional()
    });

export const requiresUserAddress = (role: string | undefined) =>
  Boolean(role) && role !== USER_ROLE.SUPERADMIN;

/** Required address for every role except SuperAdmin. */
export const userAddressFields = {
  address: yup.string().when('role', {
    is: requiresUserAddress,
    then: (schema) => schema.trim().required('Address is required'),
    otherwise: (schema) => schema.optional()
  }),
  city: yup.string().when('role', {
    is: requiresUserAddress,
    then: (schema) => schema.trim().required('City is required'),
    otherwise: (schema) => schema.optional()
  }),
  zipCode: yup.string().when('role', {
    is: requiresUserAddress,
    then: (schema) =>
      schema
        .trim()
        .length(5, 'Zip Code must be exactly 5 digits')
        .required('Zip Code is required'),
    otherwise: (schema) => schema.optional()
  }),
  state: yup.string().when('role', {
    is: requiresUserAddress,
    then: (schema) => schema.trim().required('State is required'),
    otherwise: (schema) => schema.optional()
  }),
  ...locationCountyRequiredFieldSchema,
  county: yup.string().when(['role', LOCATION_COUNTY_REQUIRED_FIELD], {
    is: (role: string | undefined, countyRequired: boolean | undefined) =>
      requiresUserAddress(role) && countyRequired === true,
    then: (schema) => schema.trim().required('County is required'),
    otherwise: (schema) => schema.trim().optional()
  })
};

/** @deprecated Use userAddressFields — address is required for all non-superadmin roles. */
export const responsiblePartyAddressFields = userAddressFields;

/** Always-required address fields (no role gate) for RP create / care coordinator. */
export const requiredAddressFields = {
  address: yup.string().trim().required('Address is required'),
  city: yup.string().trim().required('City is required'),
  zipCode: yup
    .string()
    .trim()
    .length(5, 'Zip Code must be exactly 5 digits')
    .required('Zip Code is required'),
  state: yup.string().trim().required('State is required'),
  ...locationCountyRequiredFieldSchema,
  county: countyWhenLocationApiHasCounties
};

const userPhoneField = (
  options?: Parameters<typeof uniqueUserPhoneYupTest>[0]
) =>
  validationRules
    .usPhone({
      fieldName: 'Phone Number',
      isRequired: true
    })
    .test(
      'unique-user-phone',
      USER_PHONE_DUPLICATE_MESSAGE,
      uniqueUserPhoneYupTest(options)
    );

export const CreateUserSchema = yup.object({
  allowOneToTwoCare: yup.boolean().optional(),
  email: validationRules.email({
    fieldName: 'Email',
    isRequired: true,
    isTrim: true
  }),
  firstName: validationRules
    .string({
      fieldName: 'First Name',
      isRequired: true,
      isTrim: true
    })
    .min(2, 'First name must be at least 2 characters long'),
  lastName: validationRules
    .string({
      fieldName: 'Last Name',
      isRequired: true,
      isTrim: true
    })
    .min(2, 'Last name must be at least 2 characters long'),
  password: validationRules
    .string({
      fieldName: 'Password',
      isRequired: false,
      isTrim: true
    })
    .min(8, 'Password must be at least 8 characters')
    .matches(
      /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@#$!%*?&])[A-Za-z\d@#$!%*?&]/,
      'Password must contain at least one uppercase letter, one lowercase letter, one number, and one special character'
    )
    .optional(),
  clientIds: yup.lazy((val) =>
    Array.isArray(val)
      ? yup.array().of(yup.string()).optional()
      : yup.string().optional()
  ),
  confirmPassword: validationRules
    .string({
      fieldName: 'Confirm Password',
      isRequired: false,
      isTrim: true
    })
    .oneOf([yup.ref('password')], 'Passwords do not match')
    .optional(),
  status: validationRules.string({
    fieldName: 'Status',
    isRequired: true,
    isTrim: true
  }),
  phone: userPhoneField()
});

/** DSP demographics — required when role is DSP (supports DSP Management filters). */
export const dspDemographicFieldsSchema = {
  gender: yup.string().when('role', {
    is: isDspRoleValue,
    then: () => dspGenderYup({ required: true }),
    otherwise: () => dspGenderYup({ required: false })
  }),
  dateOfBirth: yup.string().when('role', {
    is: isDspRoleValue,
    then: () => dspDateOfBirthYup({ required: true }),
    otherwise: () => dspDateOfBirthYup()
  })
};

// Schema for inviting users (no password required)
export const InviteUserSchema = yup.object({
  allowOneToTwoCare: yup.boolean().optional(),
  email: validationRules.email({
    fieldName: 'Email',
    isRequired: true,
    isTrim: true
  }),
  firstName: validationRules
    .string({
      fieldName: 'First Name',
      isRequired: true,
      isTrim: true
    })
    .min(2, 'First name must be at least 2 characters long'),
  lastName: validationRules
    .string({
      fieldName: 'Last Name',
      isRequired: true,
      isTrim: true
    })
    .min(2, 'Last name must be at least 2 characters long'),
  role: validationRules.string({
    fieldName: 'Role',
    isRequired: true,
    isTrim: true
  }),
  clientIds: familyAwareClientIdsSchema(),
  authProvider: validationRules.string({
    fieldName: 'Auth Provider',
    isRequired: true,
    isTrim: true
  }),
  phone: userPhoneField(),
  ...userAddressFields,
  stateCounties: yup
    .array()
    .of(
      yup.object({
        state: yup.string().required(),
        counties: yup.array().of(yup.string().defined()).default([]).defined()
      })
    )
    .optional(),
  ...dspDemographicFieldsSchema
});

export const UpdateUserSchema = CreateUserSchema.omit([
  'password',
  'confirmPassword'
]);

export const createUpdateUserSchema = (excludeUserId?: string) =>
  UpdateUserSchema.shape({
    phone: userPhoneField({ excludeUserId })
  });

export const selfProfileSchema = yup.object({
  firstName: validationRules
    .string({
      fieldName: 'First Name',
      isRequired: true,
      isTrim: true
    })
    .min(2, 'First name must be at least 2 characters long'),
  lastName: validationRules
    .string({
      fieldName: 'Last Name',
      isRequired: true,
      isTrim: true
    })
    .min(2, 'Last name must be at least 2 characters long'),
  phone: validationRules.usPhone({
    fieldName: 'Phone Number',
    isRequired: true
  }),
  state: validationRules.string({
    fieldName: 'State',
    isRequired: false,
    isTrim: true
  }),
  county: validationRules.string({
    fieldName: 'County',
    isRequired: false,
    isTrim: true
  })
});

export type SelfProfileSchemaType = yup.InferType<typeof selfProfileSchema>;

export const communicationPreferencesSchema = yup.object({
  preferredCommunicationMethod: yup
    .string()
    .oneOf(
      ['email', 'text', 'phone_call'],
      'Preferred communication method is required'
    )
    .required('Preferred communication method is required'),
  email: yup.string().when('preferredCommunicationMethod', {
    is: 'email',
    then: () =>
      validationRules.email({
        fieldName: 'Email',
        isRequired: true,
        isTrim: true
      }),
    otherwise: (schema) => schema.optional().strip()
  }),
  phone: yup.string().when('preferredCommunicationMethod', {
    is: (value: string) => value === 'text' || value === 'phone_call',
    then: () =>
      validationRules.usPhone({
        fieldName: 'Phone Number',
        isRequired: true
      }),
    otherwise: (schema) => schema.optional().strip()
  })
});

export type CommunicationPreferencesSchemaType = yup.InferType<
  typeof communicationPreferencesSchema
>;
