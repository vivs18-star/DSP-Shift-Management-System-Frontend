/**
 * Document type filter values sent as `documentType` on GET /files.
 * Note: uploads currently persist `document_type` as NULL; the UI shows that as "Other".
 * The API treats filter value "Other" as NULL, blank, or literal "other" (see files.service).
 */
export const FILE_DOCUMENT_TYPE_OPTIONS = [
  { labelKey: 'options.documentTypes.careSupports', value: 'Care Plan' },
  { labelKey: 'options.documentTypes.medicalRecord', value: 'Medical Record' },
  { labelKey: 'options.documentTypes.timeSheet', value: 'Time Sheet' },
  {
    labelKey: 'options.documentTypes.incidentReport',
    value: 'Incident Report'
  },
  {
    labelKey: 'options.documentTypes.formSubmission',
    value: 'Form Submission'
  },
  {
    labelKey: 'options.documentTypes.trainingCertificate',
    value: 'Training Certificate'
  },
  { labelKey: 'options.documentTypes.photoId', value: 'Photo ID' },
  {
    labelKey: 'options.documentTypes.insuranceDocument',
    value: 'Insurance Document'
  },
  { labelKey: 'options.documentTypes.other', value: 'Other' }
] as const;

export const UPLOAD_DATE_PRESET_OPTIONS = [
  { labelKey: 'options.datePresets.allDates', value: '' },
  { labelKey: 'options.datePresets.today', value: 'today' },
  { labelKey: 'options.datePresets.thisWeek', value: 'week' },
  { labelKey: 'options.datePresets.thisMonth', value: 'month' },
  { labelKey: 'options.datePresets.thisQuarter', value: 'quarter' },
  { labelKey: 'options.datePresets.thisYear', value: 'year' }
] as const;
