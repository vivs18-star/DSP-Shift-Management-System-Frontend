export interface ShiftIncidentDTO {
  id: string;
  orgId: string;
  visitId: string;
  clientId: string | null;
  dspId: string | null;
  occurredAt: string;
  location: string | null;
  details: string;
  actionItemId: string | null;
  createdBy: string | null;
  createdAt: string;
}

export interface CreateShiftIncidentPayload {
  visitId: string;
  occurredAt?: string;
  /** Autofill baseline from modal open — used server-side to detect manual time edits. */
  defaultOccurredAt?: string;
  location?: string;
  /** Original location when modal opened — used server-side to detect location changes. */
  originalLocation?: string;
  details: string;
}
