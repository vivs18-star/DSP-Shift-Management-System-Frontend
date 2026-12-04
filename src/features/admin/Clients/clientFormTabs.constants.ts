export const CLIENT_FORM_PORTAL_ROOT_ID = 'client-form-root';

export const CLIENT_FORM_PRIMARY_TABS = {
  information: 'information',
  hours: 'hours',
  checklist: 'checklist',
  documents: 'documents'
} as const;

export type ClientFormPrimaryTabId =
  (typeof CLIENT_FORM_PRIMARY_TABS)[keyof typeof CLIENT_FORM_PRIMARY_TABS];

export const CLIENT_FORM_DOCUMENTS_SUB_TABS = {
  files: 'files',
  careSupports: 'careSupports'
} as const;

export type ClientFormDocumentsSubTabId =
  (typeof CLIENT_FORM_DOCUMENTS_SUB_TABS)[keyof typeof CLIENT_FORM_DOCUMENTS_SUB_TABS];
