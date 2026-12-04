import { SCHEDULE_TIME_INTERVAL } from '@constant/index';
import { validationRules } from '@helper/validation';
import * as yup from 'yup';

import {
  SHIFT_SUMMARY_MIN_LENGTH,
  hasMinimumShiftSummaryLength
} from './shiftSummaryValidation';

export { SHIFT_SUMMARY_MIN_LENGTH } from './shiftSummaryValidation';

const MAX_FILE_SIZE = 2 * 1024 * 1024;
const SUPPORTED_FORMATS = ['image/png', 'image/jpg', 'image/jpeg'];

const checklistNoteRule = (checkedField: string, label: string) =>
  validationRules
    .string({
      fieldName: `${label} note`,
      isRequired: false,
      isTrim: true,
      maxLength: 500
    })
    .test(
      `${checkedField}-note-required`,
      `${label} note is required`,
      function checklistNoteValidation(value) {
        if (this.parent.draft || !this.parent[checkedField]) return true;
        return Boolean(value?.trim());
      }
    )
    .optional();

export type NewShiftSchemaOptions = {
  /**
   * Clock-in/ongoing workspace (Current Shift) drives timing from
   * clock-in/clock-out and doesn't collect a scheduled window, so those
   * fields are not required on this path.
   */
  isOngoingContext?: boolean;
};

export const createNewShiftSchema = (options?: NewShiftSchemaOptions) => {
  const isOngoingContext = Boolean(options?.isOngoingContext);

  return yup.object().shape({
    startedAt: validationRules
      .string({ fieldName: 'Start Time', isRequired: false })
      .test(
        'start-time-required',
        'Start time is required',
        function startTimeValidation(value) {
          if (this.parent.draft) return true;
          return !!value;
        }
      ),

    endedAt: validationRules
      .string({ fieldName: 'End Time', isRequired: false })
      .test(
        'end-time-required',
        'End time is required',
        function endTimeValidation(value) {
          if (this.parent.draft) return true;
          return !!value;
        }
      )
      .test(
        'end-time-after-start-time',
        'End time must be after start time',
        function endAfterStart(value) {
          if (this.parent.draft) return true;
          const { startedAt } = this.parent;
          if (value && startedAt && new Date(startedAt) >= new Date(value))
            return false;
          return true;
        }
      ),
    serviceType: validationRules
      .object({
        fieldName: 'Service type',
        isRequired: false,
        schema: {
          value: validationRules.string({
            fieldName: 'Service type'
          }),
          label: validationRules.string({
            fieldName: 'Service type'
          })
        }
      })
      .test(
        'service-type-required',
        'Service type is required',
        function serviceTypeValidation() {
          // Service type is no longer collected on DSP shift flows.
          return true;
        }
      ),
    notes: validationRules
      .string({
        fieldName: 'Notes',
        isRequired: false,
        isTrim: true,
        maxLength: 500
      })
      .test(
        'notes-required',
        'Notes are required before ending the shift',
        function notesValidation(value) {
          if (this.parent.draft) return true;
          return Boolean(value?.trim());
        }
      )
      .test(
        'notes-min-length',
        `Shift Summary must be at least ${SHIFT_SUMMARY_MIN_LENGTH} characters`,
        function notesMinLengthValidation(value) {
          if (this.parent.draft) return true;
          return hasMinimumShiftSummaryLength(value);
        }
      )
      .optional(),
    image: yup
      .mixed<FileList | unknown[]>()
      .nullable()
      .test('fileSize', 'File size should be less than 2MB', (value) => {
        if (!value || value.length === 0) return true;
        return Array.from(value as unknown[]).every((item: unknown) => {
          if (typeof item === 'string') return true;
          const file =
            item && typeof item === 'object' && 'file' in item
              ? (item as { file: File }).file
              : (item as File);
          return file instanceof File && file.size <= MAX_FILE_SIZE;
        });
      })
      .test(
        'fileFormat',
        'Unsupported file format. Only jpg, jpeg, png allowed',
        (value) => {
          if (!value || value.length === 0) return true;
          return Array.from(value as unknown[]).every((item: unknown) => {
            if (typeof item === 'string') return true;
            const file =
              item && typeof item === 'object' && 'file' in item
                ? (item as { file: File }).file
                : (item as File);
            return (
              file instanceof File && SUPPORTED_FORMATS.includes(file.type)
            );
          });
        }
      )
      .optional(),
    filePaths: yup.array().of(yup.string()).nullable().notRequired(),
    filePathsToDelete: yup.array().of(yup.string()).nullable().notRequired(),
    clientPresent: validationRules
      .boolean({
        fieldName: 'Client present',
        isRequired: false
      })
      .optional(),
    medicationReviewed: validationRules
      .boolean({
        fieldName: 'Medication Reviewed',
        isRequired: false
      })
      .optional(),
    medicationSupportProvided: validationRules
      .boolean({
        fieldName: 'Medication Support Provided',
        isRequired: false
      })
      .optional(),
    safetyCheck: validationRules
      .boolean({
        fieldName: 'Safety Check',
        isRequired: false
      })
      .optional(),
    followUp: validationRules
      .boolean({
        fieldName: 'Follow Up',
        isRequired: false
      })
      .optional(),
    clientPresentNote: checklistNoteRule('clientPresent', 'Client Present'),
    medicationReviewedNote: checklistNoteRule(
      'medicationReviewed',
      'Medication Reviewed'
    ),
    followUpNote: checklistNoteRule('followUp', 'Follow Up Required'),
    safetyCheckNote: checklistNoteRule('safetyCheck', 'Safety Check Complete'),
    attestation: validationRules
      .boolean({
        fieldName: 'Attesation checkbox',
        isRequired: false
      })
      .test(
        'Checked',
        'Please check and sign acknowledgement',
        function attestationValidation(value) {
          if (this.parent.draft) return true;
          return !!value;
        }
      ),
    attestationName: validationRules
      .string({
        fieldName: 'Attestation name',
        isRequired: false
      })
      .test(
        'Attestation name required',
        'Please check and sign acknowledgement',
        function attestationNameValidation(value) {
          if (this.parent.draft) return true;
          return !!value;
        }
      ),
    // attestation_image: yup.mixed<File | string>().nullable(),
    clientId: validationRules
      .string({
        fieldName: 'Patient name',
        isRequired: true
      })
      .min(2, 'Patient name must be at least 2 characters long'),
    isNewPatient: validationRules
      .boolean({
        fieldName: 'Is New Patient',
        isRequired: false
      })
      .optional(),
    address: validationRules
      .string({
        fieldName: 'Address',
        isRequired: false
      })
      .test(
        'Address required',
        'Address is required',
        function addressValidation(value) {
          if (this.parent.draft) return true;
          return !!value;
        }
      ),
    submittedAt: validationRules
      .string({
        fieldName: 'Submitted At',
        isRequired: false
      })
      .optional(),
    scheduledStartAt: validationRules
      .string({
        fieldName: 'Scheduled Start',
        isRequired: false
      })
      .test(
        'scheduled-start-required',
        'Scheduled start date and time are required',
        function scheduledStartValidation(value) {
          if (isOngoingContext) return true;
          if (this.parent.draft) return true;
          if (!value) return false;
          return !Number.isNaN(new Date(value).getTime());
        }
      ),
    scheduledEndAt: validationRules
      .string({
        fieldName: 'Scheduled End',
        isRequired: false
      })
      .test(
        'scheduled-end-required',
        'Scheduled end date and time are required',
        function scheduledEndValidation(value) {
          if (isOngoingContext) return true;
          if (this.parent.draft) return true;
          if (!value) return false;
          return !Number.isNaN(new Date(value).getTime());
        }
      )
      .test(
        'scheduled-end-after-start',
        'Scheduled end must be after scheduled start',
        function scheduledEndAfterStart(value) {
          if (isOngoingContext) return true;
          if (this.parent.draft) return true;
          const { scheduledStartAt } = this.parent;
          if (!value || !scheduledStartAt) return true;
          return new Date(scheduledStartAt) < new Date(value);
        }
      )
      .test(
        'scheduled-end-min-offset',
        `Scheduled end must be at least ${SCHEDULE_TIME_INTERVAL} minutes after scheduled start`,
        function scheduledEndMinOffset(value) {
          if (isOngoingContext) return true;
          if (this.parent.draft) return true;
          const { scheduledStartAt } = this.parent;
          if (!value || !scheduledStartAt) return true;
          const startMs = new Date(scheduledStartAt).getTime();
          const endMs = new Date(value).getTime();
          if (Number.isNaN(startMs) || Number.isNaN(endMs)) return true;
          return endMs >= startMs + SCHEDULE_TIME_INTERVAL * 60_000;
        }
      ),
    latitude: validationRules
      .number({
        fieldName: 'Latitude',
        isRequired: false
      })
      .optional(),
    longitude: validationRules
      .number({
        fieldName: 'Longitude',
        isRequired: false
      })
      .optional(),
    gpsAccuracy: validationRules
      .number({
        fieldName: 'GPS Accuracy',
        isRequired: false
      })
      .optional(),
    signature: validationRules
      .string({
        fieldName: 'Signature',
        isRequired: false
      })
      .test(
        'Signature required',
        'Please check and sign acknowledgement',
        function signatureValidation(value) {
          if (this.parent.draft) return true;
          return !!value;
        }
      ),
    draft: validationRules
      .boolean({
        fieldName: 'Draft',
        isRequired: false
      })
      .optional(),
    mileageAmount: validationRules
      .number({
        fieldName: 'Mileage',
        isRequired: false
      })
      .nullable()
      .transform((value, originalValue) =>
        originalValue === '' || originalValue == null ? null : value
      )
      .optional(),
    mileageDestinations: validationRules
      .string({
        fieldName: 'Destination(s)',
        isRequired: false,
        isTrim: true
      })
      .when('mileageAmount', {
        is: (value: number | null | undefined) =>
          value != null && Number(value) > 0,
        then: (schema) =>
          schema.required(
            'Destination(s) are required when mileage is entered'
          ),
        otherwise: (schema) => schema.optional()
      }),
    mileageSupportedNeed: validationRules
      .string({
        fieldName: 'Desired Outcomes or Need that was Supported',
        isRequired: false,
        isTrim: true
      })
      .when('mileageAmount', {
        is: (value: number | null | undefined) =>
          value != null && Number(value) > 0,
        then: (schema) =>
          schema.required(
            'Desired outcomes or supported need is required when mileage is entered'
          ),
        otherwise: (schema) => schema.optional()
      }),
    hasAdminTime: yup.boolean().optional(),
    adminTimeReason: yup
      .string()
      .trim()
      .max(500)
      .test(
        'admin-time-reason-required',
        'Reason for Admin time is required.',
        function adminTimeReasonValidation(value) {
          if (this.parent.draft || !this.parent.hasAdminTime) return true;
          return Boolean(value?.trim());
        }
      )
      .optional()
  });
};

export const newShiftSchema = createNewShiftSchema();

export type NewShiftFormSchemaType = yup.InferType<typeof newShiftSchema>;
