import type {
  SupportTicketAttachment,
  SupportTicketDetail,
  SupportTicketEvent,
  SupportTicketInternalNote,
  SupportTicketMessage,
  SupportTicketUserSummary
} from '@api/types/supportTickets.dto';

/**
 * Ticket detail payload shaping (#1071). The detail page (`/dsp/my-tickets/:id`
 * and the admin detail route) dereferences nested lists and strings directly
 * (`.trim()`, `.map()`, `.sort()`), so one missing or mistyped field from the
 * API took the whole page down to the route error screen. Every field the page
 * reads is coerced to the shape the DTO promises before it reaches React.
 */

type UnknownRecord = Record<string, unknown>;

const isRecord = (value: unknown): value is UnknownRecord =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

const toStringOrNull = (value: unknown): string | null => {
  if (typeof value === 'string') return value;
  if (typeof value === 'number' || typeof value === 'boolean') {
    return String(value);
  }
  return null;
};

const toStringOrEmpty = (value: unknown): string => toStringOrNull(value) ?? '';

const toNumberOrNull = (value: unknown): number | null => {
  if (typeof value === 'number' && Number.isFinite(value)) return value;
  if (typeof value === 'string' && value.trim()) {
    const parsed = Number(value);
    return Number.isFinite(parsed) ? parsed : null;
  }
  return null;
};

/** Dates may arrive as ISO strings or serialised Date objects; keep strings. */
const toDateString = (value: unknown): string => {
  if (typeof value === 'string') return value;
  if (value instanceof Date && !Number.isNaN(value.getTime())) {
    return value.toISOString();
  }
  return '';
};

const toDateStringOrNull = (value: unknown): string | null => {
  const date = toDateString(value);
  return date ? date : null;
};

const toRecords = (value: unknown): UnknownRecord[] =>
  Array.isArray(value) ? value.filter(isRecord) : [];

export const normalizeSupportTicketUser = (
  value: unknown
): SupportTicketUserSummary | null => {
  if (!isRecord(value)) return null;
  return {
    id: toStringOrEmpty(value.id),
    name: toStringOrNull(value.name),
    email: toStringOrNull(value.email)
  };
};

export const normalizeSupportTicketAttachment = (
  value: UnknownRecord
): SupportTicketAttachment => ({
  id: toStringOrEmpty(value.id),
  fileId: toStringOrEmpty(value.fileId),
  originalFilename: toStringOrNull(value.originalFilename),
  mimeType: toStringOrNull(value.mimeType),
  byteSize: toNumberOrNull(value.byteSize),
  uploadedBy: normalizeSupportTicketUser(value.uploadedBy),
  createdAt: toDateString(value.createdAt)
});

const normalizeAttachments = (value: unknown): SupportTicketAttachment[] =>
  toRecords(value).map(normalizeSupportTicketAttachment);

const normalizeMessage = (value: UnknownRecord): SupportTicketMessage => ({
  id: toStringOrEmpty(value.id),
  body: toStringOrEmpty(value.body),
  isInternal: Boolean(value.isInternal),
  author: normalizeSupportTicketUser(value.author),
  attachments: normalizeAttachments(value.attachments),
  createdAt: toDateString(value.createdAt)
});

const normalizeInternalNote = (
  value: UnknownRecord
): SupportTicketInternalNote => ({
  id: toStringOrEmpty(value.id),
  body: toStringOrEmpty(value.body),
  author: normalizeSupportTicketUser(value.author),
  attachments: normalizeAttachments(value.attachments),
  createdAt: toDateString(value.createdAt)
});

const normalizeEvent = (value: UnknownRecord): SupportTicketEvent => ({
  id: toStringOrEmpty(value.id),
  eventType: toStringOrEmpty(value.eventType),
  message: toStringOrEmpty(value.message),
  actor: normalizeSupportTicketUser(value.actor),
  metadata: isRecord(value.metadata) ? value.metadata : null,
  createdAt: toDateString(value.createdAt)
});

/**
 * Returns a detail object that is safe to render, or `null` when the payload
 * is not a ticket at all (the page then shows its "not found" state instead of
 * crashing).
 */
export const normalizeSupportTicketDetail = (
  value: unknown
): SupportTicketDetail | null => {
  if (!isRecord(value)) return null;

  const raw = value as UnknownRecord;

  return {
    ...(raw as unknown as SupportTicketDetail),
    id: toStringOrEmpty(raw.id),
    ticketNumber: toStringOrEmpty(raw.ticketNumber),
    subject: toStringOrEmpty(raw.subject),
    status: toStringOrEmpty(raw.status) as SupportTicketDetail['status'],
    priority: toStringOrEmpty(raw.priority) as SupportTicketDetail['priority'],
    issueCategory: toStringOrNull(
      raw.issueCategory
    ) as SupportTicketDetail['issueCategory'],
    classification: toStringOrNull(
      raw.classification
    ) as SupportTicketDetail['classification'],
    routedTeam: toStringOrNull(
      raw.routedTeam
    ) as SupportTicketDetail['routedTeam'],
    source: toStringOrEmpty(raw.source) as SupportTicketDetail['source'],
    sourceLabel: toStringOrNull(raw.sourceLabel),
    requester: normalizeSupportTicketUser(raw.requester),
    assignedTo: normalizeSupportTicketUser(raw.assignedTo),
    dsp: normalizeSupportTicketUser(raw.dsp),
    createdBy: normalizeSupportTicketUser(raw.createdBy),
    clientName: toStringOrNull(raw.clientName),
    visitId: toStringOrNull(raw.visitId),
    patientId: toStringOrNull(raw.patientId),
    githubIssueNumber: toNumberOrNull(raw.githubIssueNumber),
    githubIssueUrl: toStringOrNull(raw.githubIssueUrl),
    description: toStringOrNull(raw.description),
    helpChatSessionId: toStringOrNull(raw.helpChatSessionId),
    helpChatHandoffActive: Boolean(raw.helpChatHandoffActive),
    escalationReason: toStringOrNull(raw.escalationReason),
    conclusion: toStringOrNull(raw.conclusion),
    createdAt: toDateString(raw.createdAt),
    updatedAt: toDateString(raw.updatedAt),
    resolvedAt: toDateStringOrNull(raw.resolvedAt),
    closedAt: toDateStringOrNull(raw.closedAt),
    reopenedAt: toDateStringOrNull(raw.reopenedAt),
    messages: toRecords(raw.messages).map(normalizeMessage),
    internalNotes: Array.isArray(raw.internalNotes)
      ? toRecords(raw.internalNotes).map(normalizeInternalNote)
      : undefined,
    attachments: normalizeAttachments(raw.attachments),
    events: toRecords(raw.events).map(normalizeEvent)
  };
};
