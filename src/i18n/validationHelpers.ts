import type { TFunction } from 'i18next';

export type ValidationT = TFunction<'common'>;

export const validationMsg = (t: ValidationT) => ({
  required: (field: string) => t('validation.required', { field }),
  invalidEmail: (field: string) => t('validation.invalidEmail', { field }),
  minLength: (field: string, min: number) =>
    t('validation.minLength', { field, min }),
  maxLength: (field: string, max: number) =>
    t('validation.maxLength', { field, max }),
  minNumber: (field: string, min: number) =>
    t('validation.minNumber', { field, min }),
  maxNumber: (field: string, max: number) =>
    t('validation.maxNumber', { field, max }),
  minItems: (field: string, min: number) =>
    t('validation.minItems', { field, min }),
  invalidPhone: (field: string) => t('validation.invalidPhone', { field }),
  invalidUsPhone: () => t('validation.invalidUsPhone'),
  passwordsMustMatch: () => t('validation.passwordsMustMatch'),
  passwordComplexity: () => t('validation.passwordComplexity'),
  passwordDifferent: () => t('validation.passwordDifferent'),
  confirmPassword: () => t('validation.confirmPassword'),
  newPasswordRequired: () => t('validation.newPasswordRequired'),
  passwordRequired: () => t('validation.passwordRequired'),
  fields: {
    email: () => t('validation.fields.email'),
    password: () => t('validation.fields.password'),
    confirmPassword: () => t('validation.fields.confirmPassword'),
    currentPassword: () => t('validation.fields.currentPassword'),
    startTime: () => t('validation.fields.startTime'),
    endTime: () => t('validation.fields.endTime'),
    serviceType: () => t('validation.fields.serviceType'),
    notes: () => t('validation.fields.notes'),
    noteFor: (label: string) => t('validation.fields.noteFor', { label }),
    clientPresent: () => t('validation.fields.clientPresent'),
    medicationReviewed: () => t('validation.fields.medicationReviewed'),
    medicationSupportProvided: () =>
      t('validation.fields.medicationSupportProvided'),
    safetyCheck: () => t('validation.fields.safetyCheck'),
    followUp: () => t('validation.fields.followUp'),
    attestationName: () => t('validation.fields.attestationName'),
    attestation: () => t('validation.fields.attestation'),
    signature: () => t('validation.fields.signature'),
    address: () => t('validation.fields.address'),
    scheduledStart: () => t('validation.fields.scheduledStart'),
    scheduledEnd: () => t('validation.fields.scheduledEnd'),
    patientName: () => t('validation.fields.patientName'),
    isNewPatient: () => t('validation.fields.isNewPatient'),
    submittedAt: () => t('validation.fields.submittedAt'),
    latitude: () => t('validation.fields.latitude'),
    longitude: () => t('validation.fields.longitude'),
    gpsAccuracy: () => t('validation.fields.gpsAccuracy'),
    draft: () => t('validation.fields.draft'),
    mileage: () => t('validation.fields.mileage'),
    mileageDestinations: () => t('validation.fields.mileageDestinations'),
    mileageSupportedNeed: () => t('validation.fields.mileageSupportedNeed'),
    adminTimeReason: () => t('validation.fields.adminTimeReason')
  },
  shift: {
    startTimeRequired: () => t('validation.shift.startTimeRequired'),
    endTimeRequired: () => t('validation.shift.endTimeRequired'),
    endAfterStart: () => t('validation.shift.endAfterStart'),
    serviceTypeRequired: () => t('validation.shift.serviceTypeRequired'),
    notesRequired: () => t('validation.shift.notesRequired'),
    timeEntryNotesRequired: () => t('validation.shift.timeEntryNotesRequired'),
    notesMinLength: (min: number) =>
      t('validation.shift.notesMinLength', { min }),
    fileSize: () => t('validation.shift.fileSize'),
    fileFormat: () => t('validation.shift.fileFormat'),
    attestationRequired: () => t('validation.shift.attestationRequired'),
    attestationNameRequired: () =>
      t('validation.shift.attestationNameRequired'),
    addressRequired: () => t('validation.shift.addressRequired'),
    scheduledStartRequired: () => t('validation.shift.scheduledStartRequired'),
    scheduledEndRequired: () => t('validation.shift.scheduledEndRequired'),
    scheduledEndAfterStart: () => t('validation.shift.scheduledEndAfterStart'),
    scheduledEndMinOffset: (minutes: number) =>
      t('validation.shift.scheduledEndMinOffset', { minutes }),
    checklistNoteRequired: (label: string) =>
      t('validation.shift.checklistNoteRequired', { label }),
    patientNameMin: () => t('validation.shift.patientNameMin'),
    signatureRequired: () => t('validation.shift.signatureRequired'),
    mileageDestinationsRequired: () =>
      t('validation.shift.mileageDestinationsRequired'),
    mileageSupportedNeedRequired: () =>
      t('validation.shift.mileageSupportedNeedRequired'),
    adminTimeReasonRequired: () => t('validation.shift.adminTimeReasonRequired')
  }
});
