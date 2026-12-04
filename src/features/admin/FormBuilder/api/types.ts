export type FormFieldType =
  | 'text'
  | 'textarea'
  | 'number'
  | 'checkbox'
  | 'radio'
  | 'select'
  | 'date'
  | 'time'
  | 'signature'
  | 'section_header'
  | 'file_upload'
  | 'instructions';

export type FormLayoutTextAlign = 'left' | 'center' | 'right';
export type FormSectionHeadingLevel = 'h2' | 'h3' | 'h4';
export type FormInstructionsTone = 'default' | 'info' | 'warning' | 'success';
export type FormChoiceLayout = 'vertical' | 'horizontal';
export type FormDateFormat =
  | 'MM/DD/YYYY'
  | 'DD/MM/YYYY'
  | 'YYYY-MM-DD'
  | 'MM-DD-YYYY'
  | 'DD-MM-YYYY';

export interface FormField {
  id: string;
  type: FormFieldType;
  label: string;
  placeholder?: string;
  helpText?: string;
  required: boolean;
  options?: Array<string | { label: string; value: string }>;
  appearance?: {
    textAlign?: FormLayoutTextAlign;
    headingLevel?: FormSectionHeadingLevel;
    tone?: FormInstructionsTone;
    choiceLayout?: FormChoiceLayout;
    selectMultiple?: boolean;
    selectSearchable?: boolean;
    dateFormat?: FormDateFormat;
  };
  order: number;
  /**
   * Set by the API on version snapshots: `false` when the renderer does not
   * know this field type (it is shown as an "unsupported field" notice).
   */
  supported?: boolean;
  validations?: {
    minLength?: number;
    maxLength?: number;
    min?: number;
    max?: number;
    minDate?: string;
    maxDate?: string;
    minTime?: string;
    maxTime?: string;
    timeStep?: number;
    accept?: string;
    maxFileSizeMb?: number;
    maxFiles?: number;
    signatureColor?: string;
    signatureBackground?: string;
  };
}

export interface FormTemplateSchema {
  fields: FormField[];
}

export type FormFieldAnswerValue = string | number | boolean | string[];
export type FormSubmissionData = Record<string, FormFieldAnswerValue>;

export type FormEntityScope = 'CLIENT' | 'DSP' | 'CARE_COORDINATOR';
export type FormTemplateStatus = 'DRAFT' | 'PUBLISHED' | 'RETIRED';
export type FormTemplateType = 'GENERIC_FORM' | 'CARE_PLAN' | 'EMERGENCY_PLAN';

export function isClientAudienceTemplateType(
  templateType: FormTemplateType | string | null | undefined
): boolean {
  return templateType === 'CARE_PLAN' || templateType === 'EMERGENCY_PLAN';
}

export function isEmergencyPlanTemplateType(
  templateType: FormTemplateType | string | null | undefined
): boolean {
  return templateType === 'EMERGENCY_PLAN';
}

/**
 * Care Supports may choose All/Specific Clients.
 * Emergency Plan templates are always org-wide; client assignment is on the plan.
 */
export function supportsSelectableClientAudience(
  templateType: FormTemplateType | string | null | undefined
): boolean {
  return templateType === 'CARE_PLAN';
}
export type FormSubmissionStatus = 'SUBMITTED' | 'DRAFT';
export type FormTemplateVersionStatus = 'DRAFT' | 'PUBLISHED' | 'RETIRED';
export type FormTemplateTargetAudience = 'USER_ROLES' | 'INDIVIDUAL_USER';

export interface FormTemplateDTO {
  id: string;
  orgId: string;
  name: string;
  description: string | null;
  folderId: string | null;
  templateType: FormTemplateType;
  userRoles: string[];
  targetAudience: FormTemplateTargetAudience;
  targetAllEntities: boolean;
  targetEntityIds: string[];
  status: FormTemplateStatus;
  currentVersion: number;
  draftSchema: FormTemplateSchema | null;
  createdById: string | null;
  createdBy: { id: string; firstName: string; lastName: string } | null;
  createdAt: string;
  updatedAt: string;
  deletedAt: string | null;
}

export interface FormTemplateVersionDTO {
  id: string;
  templateId: string;
  version: number;
  schema: FormTemplateSchema;
  userRoles: string[];
  targetAudience: FormTemplateTargetAudience;
  targetAllEntities: boolean;
  targetEntityIds: string[];
  status: FormTemplateVersionStatus;
  notes: string | null;
  createdById: string | null;
  createdBy: { id: string; firstName: string; lastName: string } | null;
  publishedById: string | null;
  publishedBy: { id: string; firstName: string; lastName: string } | null;
  publishedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface FormSubmissionDTO {
  id: string;
  orgId: string;
  templateId: string;
  templateVersionId: string;
  entityType: FormEntityScope | null;
  entityId: string | null;
  data: FormSubmissionData;
  status: FormSubmissionStatus;
  template?: FormTemplateDTO;
  templateVersion?: FormTemplateVersionDTO;
  submittedById?: string | null;
  submittedBy:
    | { id: string; firstName: string; lastName: string }
    | string
    | null;
  submittedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface CreateFormSubmissionPayload {
  templateId: string;
  templateVersionId?: string;
  entityType?: FormEntityScope;
  entityId?: string | null;
  data: FormSubmissionData;
  status?: FormSubmissionStatus;
}

export interface CreateFormTemplatePayload {
  name: string;
  description?: string;
  folderId?: string;
  templateType?: FormTemplateType;
  userRoles?: string[];
  targetAudience?: FormTemplateTargetAudience;
  targetAllEntities?: boolean;
  targetEntityIds?: string[];
  draftSchema?: FormTemplateSchema;
}

export interface UpdateFormTemplatePayload {
  name?: string;
  description?: string;
  folderId?: string;
  templateType?: FormTemplateType;
  userRoles?: string[];
  targetAudience?: FormTemplateTargetAudience;
  targetAllEntities?: boolean;
  targetEntityIds?: string[];
  draftSchema?: FormTemplateSchema;
}

export interface UpdateVersionPayload {
  draftSchema?: FormTemplateSchema;
  notes?: string;
  userRoles?: string[];
  targetAudience?: FormTemplateTargetAudience;
  targetAllEntities?: boolean;
  targetEntityIds?: string[];
}

export interface ListFormTemplatesFilters {
  page?: number;
  limit?: number;
  search?: string;
  userRole?: string;
  folderId?: string;
  status?: FormTemplateStatus;
  templateType?: FormTemplateType;
}

export interface PaginatedFormTemplates {
  data: FormTemplateDTO[];
  total: number;
  page?: number;
  limit?: number;
  hasMore?: boolean;
}

export interface FormTemplateDetailResponse {
  template: FormTemplateDTO;
  latestPublishedVersion: FormTemplateVersionDTO | null;
  draftVersion: FormTemplateVersionDTO | null;
}

export interface UnsupportedFieldInfo {
  id: string;
  type: string;
  label: string;
}

type UserSummary = { id: string; firstName: string; lastName: string };

/** GET /form-template/:id/versions/:version/snapshot */
export interface FormTemplateVersionSnapshotDTO {
  templateId: string;
  templateName: string;
  templateDescription: string | null;
  templateType: FormTemplateType;
  templateStatus: FormTemplateStatus;
  currentVersion: number;
  versionId: string;
  version: number;
  status: FormTemplateVersionStatus;
  notes: string | null;
  isCurrent: boolean;
  targetAudience: FormTemplateTargetAudience;
  targetAllEntities: boolean;
  targetEntityIds: string[];
  userRoles: string[];
  schema: FormTemplateSchema;
  unsupportedFields: UnsupportedFieldInfo[];
  createdBy: UserSummary | null;
  publishedBy: UserSummary | null;
  publishedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

/** DELETE /form-template/:id/versions/:version */
export interface DiscardDraftVersionResponse {
  id: string;
  templateId: string;
  version: number;
}

export interface CreateNewVersionResponse {
  template: FormTemplateDTO;
  draftVersion: FormTemplateVersionDTO;
}

export type AssignedFormSubmissionStatus = 'PENDING' | 'DRAFT' | 'SUBMITTED';

export interface AssignedFormClient {
  id: string;
  firstName: string | null;
  lastName: string | null;
}

export interface DspFormTemplateListItem {
  template: FormTemplateDTO;
  publishedVersion: FormTemplateVersionDTO;
  hasSubmitted: boolean;
  submissionStatus?: AssignedFormSubmissionStatus;
  submissionId?: string | null;
  submittedAt: string | null;
  /** Present for Admin/SuperAdmin submitted care-plan rows */
  client?: AssignedFormClient;
  entityType?: FormEntityScope | null;
  entityId?: string | null;
}
