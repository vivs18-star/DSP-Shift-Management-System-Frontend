import { SCHEDULE_TIME_INTERVAL } from '@constant/index';
import { validationRules } from '@helper/validation';
import * as yup from 'yup';

import { validationMsg, type ValidationT } from '@/i18n/validationHelpers';

import {
  SHIFT_SUMMARY_MIN_LENGTH,
  hasMinimumShiftSummaryLength
} from './shiftSummaryValidation';

export { SHIFT_SUMMARY_MIN_LENGTH } from './shiftSummaryValidation';

const MAX_FILE_SIZE = 2 * 1024 * 1024;
const SUPPORTED_FORMATS = ['image/png', 'image/jpg', 'image/jpeg'];

const checklistNoteRule = (
  checkedField: string,
  label: string,
  v: ReturnType<typeof validationMsg>
) =>
  validationRules
    .string({
      fieldName: v.fields.noteFor(label),
      isRequired: false,
      isTrim: true,
      maxLength: 500
    })
    .test(
      `${checkedField}-note-required`,
      v.shift.checklistNoteRequired(label),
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
  /** Retrospective Add Time Entry — checklist/notepad may satisfy documentation. */
  isTimeEntryMode?: boolean;
};

export const createNewShiftSchema = (
  t: ValidationT,
  options?: NewShiftSchemaOptions
) => {
  const v = validationMsg(t);
  const isOngoingContext = Boolean(options?.isOngoingContext);
  const isTimeEntryMode = Boolean(options?.isTimeEntryMode);

  return yup.object().shape({
    startedAt: validationRules
      .string({ fieldName: v.fields.startTime(), isRequired: false })
      .test(
        'start-time-required',
        v.shift.startTimeRequired(),
        function startTimeValidation(value) {
          if (this.parent.draft) return true;
          return !!value;
        }
      ),

    endedAt: validationRules
      .string({ fieldName: v.fields.endTime(), isRequired: false })
      .test(
        'end-time-required',
        v.shift.endTimeRequired(),
        function endTimeValidation(value) {
          if (this.parent.draft) return true;
          return !!value;
        }
      )
      .test(
        'end-time-after-start-time',
        v.shift.endAfterStart(),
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
        fieldName: v.fields.serviceType(),
        isRequired: false,
        schema: {
          value: validationRules.string({
            fieldName: v.fields.serviceType()
          }),
          label: validationRules.string({
            fieldName: v.fields.serviceType()
          })
        }
      })
      .test(
        'service-type-required',
        v.shift.serviceTypeRequired(),
        function serviceTypeValidation() {
          // Service type is no longer collected on DSP shift flows.
          return true;
        }
      ),
    notes: validationRules
      .string({
        fieldName: v.fields.notes(),
        isRequired: false,
        isTrim: true,
        maxLength: 500
      })
      .test(
        'notes-required',
        isTimeEntryMode
          ? v.shift.timeEntryNotesRequired()
          : v.shift.notesRequired(),
        function notesValidation(value) {
          if (this.parent.draft) return true;
          return Boolean(value?.trim());
        }
      )
      .test(
        'notes-min-length',
        v.shift.notesMinLength(SHIFT_SUMMARY_MIN_LENGTH),
        function notesMinLengthValidation(value) {
          if (this.parent.draft) return true;
          if (isTimeEntryMode) return Boolean(value?.trim());
          return hasMinimumShiftSummaryLength(value);
        }
      )
      .optional(),
    image: yup
      .mixed<FileList | unknown[]>()
      .nullable()
      .test('fileSize', v.shift.fileSize(), (value) => {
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
      .test('fileFormat', v.shift.fileFormat(), (value) => {
        if (!value || value.length === 0) return true;
        return Array.from(value as unknown[]).every((item: unknown) => {
          if (typeof item === 'string') return true;
          const file =
            item && typeof item === 'object' && 'file' in item
              ? (item as { file: File }).file
              : (item as File);
          return file instanceof File && SUPPORTED_FORMATS.includes(file.type);
        });
      })
      .optional(),
    filePaths: yup.array().of(yup.string()).nullable().notRequired(),
    filePathsToDelete: yup.array().of(yup.string()).nullable().notRequired(),
    clientPresent: validationRules
      .boolean({
        fieldName: v.fields.clientPresent(),
        isRequired: false
      })
      .optional(),
    medicationReviewed: validationRules
      .boolean({
        fieldName: v.fields.medicationReviewed(),
        isRequired: false
      })
      .optional(),
    medicationSupportProvided: validationRules
      .boolean({
        fieldName: v.fields.medicationSupportProvided(),
        isRequired: false
      })
      .optional(),
    safetyCheck: validationRules
      .boolean({
        fieldName: v.fields.safetyCheck(),
        isRequired: false
      })
      .optional(),
    followUp: validationRules
      .boolean({
        fieldName: v.fields.followUp(),
        isRequired: false
      })
      .optional(),
    clientPresentNote: checklistNoteRule(
      'clientPresent',
      v.fields.clientPresent(),
      v
    ),
    medicationReviewedNote: checklistNoteRule(
      'medicationReviewed',
      v.fields.medicationReviewed(),
      v
    ),
    followUpNote: checklistNoteRule('followUp', v.fields.followUp(), v),
    safetyCheckNote: checklistNoteRule(
      'safetyCheck',
      v.fields.safetyCheck(),
      v
    ),
    attestation: validationRules
      .boolean({
        fieldName: v.fields.attestation(),
        isRequired: false
      })
      .test(
        'Checked',
        v.shift.attestationRequired(),
        function attestationValidation(value) {
          if (this.parent.draft) return true;
          return !!value;
        }
      ),
    attestationName: validationRules
      .string({
        fieldName: v.fields.attestationName(),
        isRequired: false
      })
      .test(
        'Attestation name required',
        v.shift.attestationNameRequired(),
        function attestationNameValidation(value) {
          if (this.parent.draft) return true;
          return !!value;
        }
      ),
    clientId: validationRules
      .string({
        fieldName: v.fields.patientName(),
        isRequired: true
      })
      .min(2, v.shift.patientNameMin()),
    isNewPatient: validationRules
      .boolean({
        fieldName: v.fields.isNewPatient(),
        isRequired: false
      })
      .optional(),
    address: validationRules
      .string({
        fieldName: v.fields.address(),
        isRequired: false
      })
      .test(
        'Address required',
        v.shift.addressRequired(),
        function addressValidation(value) {
          if (this.parent.draft) return true;
          return !!value;
        }
      ),
    submittedAt: validationRules
      .string({
        fieldName: v.fields.submittedAt(),
        isRequired: false
      })
      .optional(),
    scheduledStartAt: validationRules
      .string({
        fieldName: v.fields.scheduledStart(),
        isRequired: false
      })
      .test(
        'scheduled-start-required',
        v.shift.scheduledStartRequired(),
        function scheduledStartValidation(value) {
          if (isOngoingContext) return true;
          if (this.parent.draft) return true;
          if (!value) return false;
          return !Number.isNaN(new Date(value).getTime());
        }
      ),
    scheduledEndAt: validationRules
      .string({
        fieldName: v.fields.scheduledEnd(),
        isRequired: false
      })
      .test(
        'scheduled-end-required',
        v.shift.scheduledEndRequired(),
        function scheduledEndValidation(value) {
          if (isOngoingContext) return true;
          if (this.parent.draft) return true;
          if (!value) return false;
          return !Number.isNaN(new Date(value).getTime());
        }
      )
      .test(
        'scheduled-end-after-start',
        v.shift.scheduledEndAfterStart(),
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
        v.shift.scheduledEndMinOffset(SCHEDULE_TIME_INTERVAL),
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
        fieldName: v.fields.latitude(),
        isRequired: false
      })
      .optional(),
    longitude: validationRules
      .number({
        fieldName: v.fields.longitude(),
        isRequired: false
      })
      .optional(),
    gpsAccuracy: validationRules
      .number({
        fieldName: v.fields.gpsAccuracy(),
        isRequired: false
      })
      .optional(),
    signature: validationRules
      .string({
        fieldName: v.fields.signature(),
        isRequired: false
      })
      .test(
        'Signature required',
        v.shift.signatureRequired(),
        function signatureValidation(value) {
          if (this.parent.draft) return true;
          return !!value;
        }
      ),
    draft: validationRules
      .boolean({
        fieldName: v.fields.draft(),
        isRequired: false
      })
      .optional(),
    mileageAmount: validationRules
      .number({
        fieldName: v.fields.mileage(),
        isRequired: false
      })
      .nullable()
      .transform((value, originalValue) =>
        originalValue === '' || originalValue == null ? null : value
      )
      .optional(),
    mileageDestinations: validationRules
      .string({
        fieldName: v.fields.mileageDestinations(),
        isRequired: false,
        isTrim: true
      })
      .when('mileageAmount', {
        is: (value: number | null | undefined) =>
          value != null && Number(value) > 0,
        then: (schema) =>
          schema.required(v.shift.mileageDestinationsRequired()),
        otherwise: (schema) => schema.optional()
      }),
    mileageSupportedNeed: validationRules
      .string({
        fieldName: v.fields.mileageSupportedNeed(),
        isRequired: false,
        isTrim: true
      })
      .when('mileageAmount', {
        is: (value: number | null | undefined) =>
          value != null && Number(value) > 0,
        then: (schema) =>
          schema.required(v.shift.mileageSupportedNeedRequired()),
        otherwise: (schema) => schema.optional()
      }),
    hasAdminTime: validationRules
      .boolean({
        fieldName: v.fields.adminTimeReason(),
        isRequired: false
      })
      .optional(),
    adminTimeReason: validationRules
      .string({
        fieldName: v.fields.adminTimeReason(),
        isRequired: false,
        isTrim: true,
        maxLength: 500
      })
      .test(
        'admin-time-reason-required',
        v.shift.adminTimeReasonRequired(),
        function adminTimeReasonValidation(value) {
          if (this.parent.draft || !this.parent.hasAdminTime) return true;
          return Boolean(value?.trim());
        }
      )
      .optional()
  });
};

export type NewShiftFormSchemaType = yup.InferType<
  ReturnType<typeof createNewShiftSchema>
>;
