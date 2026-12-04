export type EmergencyPlanScope = 'GLOBAL' | 'CLIENTS';
export type EmergencyPlanSourceType = 'FORM' | 'DOCUMENT';
/**
 * Plan lifecycle (API `EmergencyPlanStatus`). Only APPROVED is current; a
 * SUPERSEDED (replaced by a newer version) or WITHDRAWN plan is never shown as
 * the client's current plan.
 */
export type EmergencyPlanStatus = 'APPROVED' | 'SUPERSEDED' | 'WITHDRAWN';

export interface EmergencyPlanClientSummary {
  id: string;
  firstName: string | null;
  lastName: string | null;
}

export interface EmergencyPlanDTO {
  id: string;
  orgId: string;
  name: string;
  scope: EmergencyPlanScope;
  clientIds: string[];
  /** Minimal client display fields when scope is CLIENTS */
  clients?: EmergencyPlanClientSummary[];
  sourceType: EmergencyPlanSourceType;
  templateId: string | null;
  formSubmissionId: string | null;
  fileId: string | null;
  /** Missing on legacy responses; treated as APPROVED (matches the API). */
  status?: EmergencyPlanStatus;
  /** Goes up on every change so cached copies can detect edits. */
  version?: number;
  statusChangedAt?: string | null;
  supersededByPlanId?: string | null;
  /** Server-computed: APPROVED and not deleted. */
  isCurrent?: boolean;
  template?: { id: string; name: string } | null;
  formSubmission?: {
    id: string;
    templateVersion?: { schema?: unknown; version?: number } | null;
    data?: Record<string, unknown>;
  } | null;
  file?: {
    id: string;
    originalFilename?: string;
    mimeType?: string | null;
  } | null;
  createdAt: string;
  updatedAt: string;
}

export interface CreateEmergencyPlanPayload {
  name: string;
  scope: EmergencyPlanScope;
  clientIds?: string[];
  sourceType: EmergencyPlanSourceType;
  formSubmissionId?: string;
  templateId?: string;
  fileId?: string;
  /** Replace this APPROVED plan; the old one becomes SUPERSEDED. */
  supersedesPlanId?: string;
}

export interface UpdateEmergencyPlanPayload {
  name?: string;
  scope?: EmergencyPlanScope;
  clientIds?: string[];
  /** APPROVED or WITHDRAWN (SUPERSEDED is only set by creating a replacement). */
  status?: Exclude<EmergencyPlanStatus, 'SUPERSEDED'>;
}
