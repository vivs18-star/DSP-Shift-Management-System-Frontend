import {
  sanitizeCarePlanDocumentLink,
  type CarePlanDocumentLink
} from '@api/types/carePlanDocumentLink.dto';
import {
  CARE_PLAN_FREQUENCY_KINDS,
  CARE_PLAN_INTERVAL_DAYS_MAX,
  CARE_PLAN_INTERVAL_DAYS_MIN,
  validateCarePlanTiming,
  type CarePlanTimingError
} from '@helper/carePlanTiming';
import {
  CLIENT_PHONE_DUPLICATE_MESSAGE,
  uniqueClientPhoneYupTest
} from '@helper/entityPhoneValidation';
import { validationRules } from '@helper/validation';
import * as yup from 'yup';

import {
  countyWhenLocationApiHasCounties,
  locationCountyRequiredFieldSchema
} from '@/schema/userSchema';

import type { CarePlanFrequencyKind } from '@api/types/shiftCarePlan.dto';

const INTERVAL_DAYS_MESSAGE = `Enter a whole number of days (${CARE_PLAN_INTERVAL_DAYS_MIN}-${CARE_PLAN_INTERVAL_DAYS_MAX}) for "Every X days".`;
const DAY_OF_WEEK_MESSAGE = 'Choose a day of the week for "Weekly".';

/**
 * Yup test for one timing parameter: fails only when the row's structured
 * timing reports this parameter's error (same rules as the API).
 */
const timingParamTest =
  (error: CarePlanTimingError) =>
  (_value: unknown, context: yup.TestContext): boolean =>
    validateCarePlanTiming(
      context.parent as Parameters<typeof validateCarePlanTiming>[0]
    ) !== error;

const carePlanDocumentLinkSchema = yup
  .mixed<CarePlanDocumentLink>()
  .nullable()
  .optional()
  .transform((value) => sanitizeCarePlanDocumentLink(value) ?? undefined);

export const carePlanItemSchema = yup.object({
  id: yup.string().required(),
  label: yup.string().required(),
  actionable: yup.boolean().optional().default(true),
  frequencyKind: yup
    .mixed<CarePlanFrequencyKind>()
    .oneOf(
      [...CARE_PLAN_FREQUENCY_KINDS],
      'Choose a timing from the list; free-text timing is not supported.'
    )
    .optional(),
  intervalHours: yup
    .number()
    .nullable()
    .optional()
    .test(
      'interval-hours-for-kind',
      'Enter the hours between (at least 1) for "Every N hours".',
      timingParamTest('intervalHoursRequired')
    ),
  timesPerDay: yup
    .number()
    .nullable()
    .optional()
    .test(
      'times-per-day-for-kind',
      'Enter the times per day (at least 1) for "N times per day".',
      timingParamTest('timesPerDayRequired')
    ),
  /** Required (whole number 1–365) when frequencyKind is EVERY_X_DAYS. */
  intervalDays: yup
    .number()
    .nullable()
    .optional()
    .test(
      'interval-days-for-kind',
      INTERVAL_DAYS_MESSAGE,
      timingParamTest('intervalDaysRequired')
    ),
  /** Optional for WEEKLY: 0 = Sunday … 6 = Saturday. */
  dayOfWeek: yup
    .number()
    .nullable()
    .optional()
    .test(
      'day-of-week-for-kind',
      DAY_OF_WEEK_MESSAGE,
      timingParamTest('dayOfWeekInvalid')
    ),
  commentRequired: yup.boolean().optional().default(false),
  timeRequired: yup.boolean().optional().default(false),
  commentHelpText: yup.string().nullable().optional().max(200),
  timeHelpText: yup.string().nullable().optional().max(200),
  category: yup.string().optional().default('CHECKLIST'),
  categoryColor: yup.string().nullable().optional(),
  frequency: yup.string().optional().default(''),
  documentLink: carePlanDocumentLinkSchema
});

export const createClientSchema = (
  excludeClientId?: string | (() => string | undefined)
) =>
  yup.object().shape({
    firstName: yup.string().required('First Name is required'),
    lastName: yup.string().required('Last Name is required'),
    phone: validationRules
      .usPhone({
        fieldName: 'Phone Number',
        isRequired: true
      })
      .test(
        'unique-client-phone',
        CLIENT_PHONE_DUPLICATE_MESSAGE,
        uniqueClientPhoneYupTest({
          excludeClientId
        }) as unknown as yup.TestFunction<string | undefined>
      ),
    address: yup.string().required('Address is required'),
    buildingNumber: yup
      .string()
      .trim()
      .max(50, 'Building number must be 50 characters or less')
      .optional()
      .default(''),
    apartmentNumber: yup
      .string()
      .trim()
      .max(50, 'Apartment number must be 50 characters or less')
      .optional()
      .default(''),
    city: yup.string().required('City is required'),
    state: yup.string().required('State is required'),
    ...locationCountyRequiredFieldSchema,
    county: countyWhenLocationApiHasCounties,
    school: yup
      .string()
      .trim()
      .max(150, 'School must be 150 characters or less')
      .optional()
      .default(''),
    pincode: yup
      .string()
      .length(5, 'Zip Code must be exactly 5 digits')
      .required('Zip Code is required'),
    country: yup.string().required('Country is required').default('US'),
    notes: yup.string().nullable().optional(),
    primaryContactName: validationRules
      .string({
        fieldName: 'Primary contact name',
        isRequired: false
      })
      .max(120, 'Primary contact name must be 120 characters or less')
      .nullable()
      .optional(),
    primaryContactPhone: validationRules
      .usPhone({
        fieldName: 'Primary contact phone',
        isRequired: false
      })
      .nullable()
      .optional(),
    availableHours: yup
      .number()
      .transform((value, originalValue) =>
        originalValue === '' || originalValue == null ? undefined : value
      )
      .min(0, 'Available hours cannot be negative')
      .typeError('Available hours must be a number')
      .required('Available hours is required'),
    dateOfService: yup
      .string()
      .nullable()
      .transform((value, originalValue) =>
        originalValue === '' || originalValue == null ? null : value
      )
      .optional(),
    monthlyHoursAllocation: yup
      .number()
      .nullable()
      .transform((value, originalValue) =>
        originalValue === '' || originalValue == null ? null : value
      )
      .min(0, 'Client total allocated hours cannot be negative')
      .typeError('Client total allocated hours must be a number')
      .optional(),
    availableMiles: yup
      .number()
      .nullable()
      .transform((value, originalValue) =>
        originalValue === '' || originalValue == null ? null : value
      )
      .min(0, 'Available miles cannot be negative')
      .typeError('Available miles must be a number')
      .optional(),
    monthlyMilesAllocation: yup
      .number()
      .nullable()
      .transform((value, originalValue) =>
        originalValue === '' || originalValue == null ? null : value
      )
      .min(0, 'Monthly miles cannot be negative')
      .typeError('Monthly miles must be a number')
      .optional(),
    status: yup.string().optional(),
    careCoordinatorId: yup.string().optional(),
    evvException: yup.boolean().optional(),
    allowTwoToOneCare: yup.boolean().optional(),
    allowThreeToOneCare: yup.boolean().optional(),
    mileageAllowed: yup.boolean().optional(),
    medicationSupportRequired: yup.boolean().optional(),
    dspIds: yup
      .array()
      .of(yup.string().required())
      .min(1, 'Please assign at least one DSP')
      .required('Assign DSP is required'),
    dspsLivingWithClient: yup.boolean().optional().default(false),
    livingWithDspIds: yup
      .array()
      .of(yup.string().required())
      .default([])
      .when('dspsLivingWithClient', {
        is: true,
        then: (schema) =>
          schema
            .min(1, 'Select at least one DSP living with the client')
            .test(
              'subset-of-assigned',
              'Living-with DSPs must be assigned to the client',
              function (value) {
                const assigned = new Set(
                  ((this.parent as { dspIds?: string[] }).dspIds ?? []).filter(
                    (id): id is string => Boolean(id)
                  )
                );
                return (value ?? []).every(
                  (id) => typeof id === 'string' && assigned.has(id)
                );
              }
            ),
        otherwise: (schema) => schema
      }),
    hasResponsibleParty: yup.boolean().optional().default(false),
    responsiblePartyIds: yup
      .array()
      .of(yup.string().required())
      .default([])
      .when('hasResponsibleParty', {
        is: true,
        then: (schema) =>
          schema.min(1, 'Select at least one Designated Representative'),
        otherwise: (schema) => schema
      }),
    accessToSensitiveInformation: yup.boolean().optional().default(false),
    carePlanItems: yup.array().of(carePlanItemSchema).optional().default([]),
    /** Client-specific freeform checklist items (category OTHER); not portal-wide. */
    otherChecklistItems: yup
      .array()
      .of(carePlanItemSchema)
      .optional()
      .default([]),
    safeZones: yup
      .array()
      .of(
        yup.object({
          id: yup.string().required(),
          label: yup.string().required(),
          address: yup.string().required(),
          latitude: yup.number().required(),
          longitude: yup.number().required()
        })
      )
      .max(5, 'A client can have at most 5 safe zones')
      .optional()
      .default([])
  });

export const CreateClientSchema = createClientSchema();

export type CreateClientSchemaType = yup.InferType<typeof CreateClientSchema>;
