/**
 * Structured timing of a care plan item (UnityDspAPI Ticket 2.6).
 * ONCE_PER_SHIFT is shown as "Every shift". EVERY_X_DAYS requires
 * `intervalDays`; WEEKLY takes an optional `dayOfWeek` (0 = Sunday … 6).
 */
export type CarePlanFrequencyKind =
  | 'ONCE_PER_SHIFT'
  | 'AT_SHIFT_START'
  | 'AT_SHIFT_END'
  | 'DAILY'
  | 'WEEKLY'
  | 'EVERY_X_DAYS'
  | 'EVERY_N_HOURS'
  | 'N_TIMES_PER_DAY';

export type ShiftCarePlanItemStatus = string;

export type CarePlanAiSuggestionStatus =
  | 'idle'
  | 'generating'
  | 'accepted'
  | 'rejected'
  | 'edited'
  | 'unresolved'
  | 'error';

export type CarePlanAiFlags = {
  aiSuggestionStatus?: CarePlanAiSuggestionStatus;
  suggestedText?: string | null;
  acceptedSnapshot?: string | null;
  generatedAt?: string | null;
  lastError?: string | null;
};

export type ShiftCarePlanSnapshotDTO = {
  id: string;
  visitId: string;
  clientId: string;
  sourceCarePlanLabelsHash: string;
  sourceCarePlanVersion: string | null;
  /**
   * Category keys that had "One Summary for Entire Section" enabled when the
   * snapshot was created (set by the API). Null/absent = per-item notes.
   */
  oneSummaryCategories?: string[] | null;
  /** Section summaries keyed by category key, e.g. { CHECKLIST: '...' }. */
  sectionSummaries?: Record<string, string> | null;
  createdAt: string;
};

export type ShiftCarePlanItemDTO = {
  id: string;
  snapshotId: string;
  visitId: string;
  clientId: string;
  sourceLabelKey: string;
  label: string;
  frequencyKind: CarePlanFrequencyKind;
  intervalHours?: number | null;
  timesPerDay?: number | null;
  /** Set when frequencyKind is EVERY_X_DAYS. */
  intervalDays?: number | null;
  /** Optional for WEEKLY: 0 = Sunday … 6 = Saturday. */
  dayOfWeek?: number | null;
  commentRequired: boolean;
  timeRequired?: boolean;
  /** When true, item must be checked before clock-out. */
  isRequired?: boolean;
  /** Client-level override; blank falls back to category System Settings. */
  commentHelpText?: string | null;
  timeHelpText?: string | null;
  category?: string;
  categoryColor?: string | null;
  status: ShiftCarePlanItemStatus;
  completedAt?: string | null;
  completedByUserId?: string | null;
  comment?: string | null;
  aiFlags?: CarePlanAiFlags | null;
  clientUpdatedAt: string;
};

export type BulkUpsertSnapshotPayload = {
  id: string;
  visitId: string;
  clientId: string;
  sourceCarePlanLabelsHash: string;
  sourceCarePlanVersion?: string;
  /**
   * Section summaries for "One Summary for Entire Section" categories, keyed
   * by category key. Merged server-side; null/blank clears that category.
   */
  sectionSummaries?: Record<string, string | null>;
  items: Array<{
    id: string;
    snapshotId: string;
    visitId: string;
    clientId: string;
    sourceLabelKey: string;
    label: string;
    frequencyKind: CarePlanFrequencyKind;
    intervalHours?: number;
    timesPerDay?: number;
    intervalDays?: number;
    dayOfWeek?: number | null;
    commentRequired: boolean;
    timeRequired?: boolean;
    isRequired?: boolean;
    commentHelpText?: string | null;
    timeHelpText?: string | null;
    category?: string;
    categoryColor?: string | null;
    status: ShiftCarePlanItemStatus;
    completedAt?: string;
    completedByUserId?: string;
    comment?: string;
    aiFlags?: CarePlanAiFlags | null;
    clientUpdatedAt: string;
  }>;
};

export type ShiftCarePlanItemAuditAction =
  | 'SUGGESTION_GENERATED'
  | 'ACCEPTED'
  | 'REJECTED'
  | 'EDITED'
  | 'UNRESOLVED'
  | 'COMMENT_SAVED';

export type ShiftCarePlanItemAuditLogDTO = {
  id: string;
  itemLabel: string;
  aiSuggestedText: string | null;
  finalSavedText: string | null;
  actionStatus: ShiftCarePlanItemAuditAction;
  statusLabel: string;
  actorUserId: string | null;
  actorName: string | null;
  createdAt: string;
};

export type UpdateShiftCarePlanItemPayload = {
  status: ShiftCarePlanItemStatus;
  comment?: string;
  completedAt?: string;
  clientUpdatedAt: string;
  aiFlags?: CarePlanAiFlags | null;
};

export type CarePlanAlignResponse = {
  suggestion: string | null;
  unresolved: boolean;
};

export type ShiftNoteGenerateMode = 'rewrite' | 'append';

export type ShiftNoteGenerateResponse = {
  notes: string;
  mode?: ShiftNoteGenerateMode;
  /** Append mode only: the existing note already covers every shift detail. */
  nothingNew?: boolean;
};

/** Body of `POST /visit/:id/ai-note-review` (review only, never saved). */
export type AiNoteReviewPayload = {
  notes: string;
};

/** Response of `POST /visit/:id/ai-note-review`. */
export type AiNoteReviewResult = {
  /** The note exactly as sent (never modified by the backend). */
  originalNotes: string;
  /** Optional grammar & clarity rewrite; null when nothing was suggested. */
  suggestion: string | null;
  hasSuggestion: boolean;
};

export type VisitSnapshotResponse = {
  snapshot: ShiftCarePlanSnapshotDTO;
  items: ShiftCarePlanItemDTO[];
};

export type ShiftAutofillVisitPrefill = {
  serviceType: string | null;
  notes: string | null;
  clientPresent: boolean;
  clientPresentNote: string | null;
  medicationReviewed: boolean;
  medicationReviewedNote: string | null;
  followUp: boolean;
  followUpNote: string | null;
  safetyCheck: boolean;
  safetyCheckNote: string | null;
};

export type ShiftAutofillItemPrefill = {
  itemId: string;
  sourceLabelKey: string;
  status: ShiftCarePlanItemStatus;
  comment: string | null;
};

export type ShiftAutofillIneligibleReason =
  | 'NO_CURRENT_SNAPSHOT'
  | 'NO_PRIOR_VISIT'
  | 'NO_PRIOR_SNAPSHOT'
  | 'CARE_PLAN_CHANGED'
  | 'ITEM_DEFINITIONS_DIFFER';

export type ShiftAutofillCandidateResponse = {
  eligible: boolean;
  reason?: ShiftAutofillIneligibleReason;
  sourceVisitId?: string;
  visitPrefill?: ShiftAutofillVisitPrefill;
  itemPrefill?: ShiftAutofillItemPrefill[];
  notesRephrased?: boolean;
  notesRephraseFailed?: boolean;
};
