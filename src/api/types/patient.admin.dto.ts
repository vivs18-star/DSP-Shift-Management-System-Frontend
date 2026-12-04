/**
 * Admin patient (client) API contract.
 * Routes and persistence use **patient**; admin UI copy uses **client** — same `id`.
 *
 * ## Files (backend-owned)
 * - List: `GET /files?relatedPatientId=<patientId>` (see `ListFilesAdminParams`).
 * - Upload: `POST /files` multipart with `relatedEntityType=PATIENT`, `relatedEntityId=<patientId>`,
 *   plus `documentType`, optional `description` / `tags` per your multipart contract.
 *
 * ## Patient list filter (optional)
 * - `GET /patient?caregiverId=<dspUserId>` — frontend sends when “All DSPs” filter is set; confirm param name.
 */

import type { CarePlanDocumentLink } from './carePlanDocumentLink.dto';
import type { CarePlanFrequencyKind } from './shiftCarePlan.dto';

/** POST /patient and PUT /patient/:id — fields the admin client form may send. */
export type PatientWritePayload = {
  firstName: string;
  lastName: string;
  address: string;
  buildingNumber?: string | null;
  apartmentNumber?: string | null;
  dspIds: string[];
  /** Assigned DSP user ids who live with the client. Empty when the checkbox is off. */
  livingWithDspIds?: string[];
  /** Designated Representative user ids attached to this client. */
  responsiblePartyIds?: string[];
  /** Yes/No flag applied to attached Designated Representatives (stored only in v1). */
  accessToSensitiveInformation?: boolean;
  /** RG Allocated Balance for selected month (admin-managed). */
  availableHours: number;
  /**
   * PUT /patient/:id only: the balance the form loaded. Required for the API to
   * apply a changed `availableHours` (otherwise it is ignored); 409 when the
   * stored balance no longer matches.
   */
  expectedAvailableHours?: number;
  /** ISO date (YYYY-MM-DD) — monthly reset anchor. */
  dateOfService?: string | null;
  /** Client Total Allocated Hours (static, manually changed). */
  monthlyHoursAllocation?: number | null;
  /** Miles allotted to Unity for selected month (admin-managed). */
  availableMiles?: number | null;
  /** Monthly miles cap / reset target. */
  monthlyMilesAllocation?: number | null;
  phone?: string;
  primaryContactName?: string | null;
  primaryContactPhone?: string | null;
  profileImageFileId?: string | null;
  county?: string;
  school?: string | null;
  notes?: string;
  /** e.g. ACTIVE | INACTIVE | PENDING — align enum with backend. */
  status?: string;
  careCoordinatorId?: string;
  evvException?: boolean;
  allowTwoToOneCare?: boolean;
  allowThreeToOneCare?: boolean;
  mileageAllowed?: boolean;
  medicationSupportRequired?: boolean;
  /** Care supports checklist items with optional actionable/frequency metadata. */
  carePlanLabels?: Array<{
    id?: string;
    label: string;
    actionable?: boolean;
    frequencyKind?: CarePlanFrequencyKind;
    intervalHours?: number;
    timesPerDay?: number;
    /** Required (whole number 1–365) when frequencyKind is EVERY_X_DAYS. */
    intervalDays?: number;
    /** Optional for WEEKLY: 0 = Sunday … 6 = Saturday. */
    dayOfWeek?: number | null;
    commentRequired?: boolean;
    timeRequired?: boolean;
    commentHelpText?: string | null;
    timeHelpText?: string | null;
    /** @deprecated */
    frequency?: string;
    /** Audit hint only (never stored): `ai_suggestion` for Generate Checklist items. */
    changeSource?: 'ai_suggestion' | 'previous_value';
    /** Audit hint only (never stored): the AI suggestion as generated. */
    aiOriginal?: Record<string, unknown>;
  }>;
  /**
   * "Why was this change made?" — required by PUT /patient/:id when the save
   * changes `carePlanLabels` (max 1000 characters); ignored otherwise.
   */
  changeReason?: string;
  carePlanCustomOptions?: string[];
  safeZones?: Array<{
    id?: string;
    label: string;
    address: string;
    latitude: number;
    longitude: number;
  }>;
};

/**
 * One Care Supports Checklist item as returned by
 * `GET /patient/:id/checklist-items` (legacy rows come back with an `id`).
 */
export type PatientChecklistItemDTO = {
  id?: string;
  label: string;
  actionable?: boolean;
  frequencyKind?: string;
  intervalHours?: number;
  timesPerDay?: number;
  intervalDays?: number | null;
  dayOfWeek?: number | null;
  commentRequired?: boolean;
  noteRequired?: boolean;
  timeRequired?: boolean;
  commentHelpText?: string | null;
  timeHelpText?: string | null;
  category?: string;
  categoryColor?: string | null;
  documentLink?: CarePlanDocumentLink | null;
  [key: string]: unknown;
};

/** Checklist tab state: `data` of GET/PUT/POST/DELETE `/patient/:id/checklist-items`. */
export type PatientChecklistState = {
  carePlanLabels: PatientChecklistItemDTO[];
  carePlanCustomOptions: string[];
  /** Only on POST / PUT `:itemId`: the item as stored. */
  item?: PatientChecklistItemDTO | null;
};

/** `PUT /patient/:id/checklist-items` — replaces the whole checklist. */
export type ReplacePatientChecklistPayload = {
  carePlanLabels: unknown[];
  carePlanCustomOptions?: string[];
  changeReason?: string;
};

/** `POST /patient/:id/checklist-items` — adds one item. */
export type CreatePatientChecklistItemPayload = Record<string, unknown> & {
  label: string;
  changeReason?: string;
};

/** `PUT /patient/:id/checklist-items/:itemId` — partial item update (e.g. a document link). */
export type UpdatePatientChecklistItemPayload = Record<string, unknown> & {
  documentLink?: CarePlanDocumentLink | null;
  changeReason?: string;
};

export type PatientHoursAdjustmentRow = {
  id: string;
  adjustmentType: string;
  hoursDelta: number | string;
  balanceBefore: number | string;
  balanceAfter: number | string;
  note?: string | null;
  visitId?: string | null;
  createdAt: string;
  createdBy?: string | null;
  monthKey?: string | null;
  createdByName?: string | null;
  createdByEmail?: string | null;
  dspName?: string | null;
  dspEmail?: string | null;
};

export type PatientHoursHistoryResponse = {
  rows: PatientHoursAdjustmentRow[];
  total: number;
  page: number;
  limit: number;
  month: string;
};

export type AdjustPatientHoursPayload = {
  hours: number;
  note?: string;
  month?: string;
};

export type PatientHoursBalanceSummary = {
  rgAllocatedBalance: number;
  clientTotalAllocatedHours: number;
  month: string;
  months: string[];
};

export type AdjustPatientMilesPayload = {
  miles: number;
  note?: string;
  month?: string;
};

export type PatientMilesBalanceSummary = {
  availableMiles: number;
  monthlyMilesAllocation: number | null;
  month: string;
  months: string[];
};

export type ClientRelationsCallRow = {
  id: string;
  callDateTime: string;
  notes?: string | null;
  concerns?: string | null;
  recordedByUserId?: string | null;
  recordedByName?: string | null;
  recordedByEmail?: string | null;
  createdAt: string;
};

export type ClientRelationsCallsHistoryResponse = {
  rows: ClientRelationsCallRow[];
  total: number;
  page: number;
  limit: number;
  hasMore?: boolean;
};

export type CreateClientRelationsCallPayload = {
  callDateTime: string;
  notes?: string;
  concerns?: string;
};
