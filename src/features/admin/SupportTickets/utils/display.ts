import {
  SupportTicketCategory,
  SupportTicketPriority,
  SupportTicketRoutedTeam,
  SupportTicketSource,
  SupportTicketStatus,
  SUPPORT_TICKET_SOURCE,
  SUPPORT_TICKET_STATUS as SUPPORT_TICKET_STATUS_VALUE
} from '@api/types/supportTickets.dto';

export const SUPPORT_TICKET_STATUS = SUPPORT_TICKET_STATUS_VALUE;

export type SupportTicketConcludingStatus =
  | typeof SUPPORT_TICKET_STATUS.RESOLVED
  | typeof SUPPORT_TICKET_STATUS.CLOSED;

export const SUPPORT_TICKET_CONCLUDING_STATUSES = new Set<SupportTicketStatus>([
  SUPPORT_TICKET_STATUS.RESOLVED,
  SUPPORT_TICKET_STATUS.CLOSED
]);

export const SUPPORT_TICKET_CONCLUSION_MAX_LENGTH = 2000;

export const SUPPORT_TICKET_CONCLUSION_I18N_KEYS: Record<
  SupportTicketConcludingStatus,
  { title: string; confirm: string; success: string }
> = {
  [SUPPORT_TICKET_STATUS.RESOLVED]: {
    title: 'detail.resolveTitle',
    confirm: 'detail.resolveConfirm',
    success: 'detail.resolvedSuccess'
  },
  [SUPPORT_TICKET_STATUS.CLOSED]: {
    title: 'detail.closeTitle',
    confirm: 'detail.closeConfirm',
    success: 'detail.closedSuccess'
  }
};

export const STATUS_LABELS: Record<SupportTicketStatus, string> = {
  [SUPPORT_TICKET_STATUS.OPEN]: 'Open',
  [SUPPORT_TICKET_STATUS.IN_PROGRESS]: 'In Progress',
  [SUPPORT_TICKET_STATUS.WAITING_ON_USER]: 'Waiting on User',
  [SUPPORT_TICKET_STATUS.RESOLVED]: 'Resolved',
  [SUPPORT_TICKET_STATUS.CLOSED]: 'Closed',
  [SUPPORT_TICKET_STATUS.REOPENED]: 'Reopened'
};

export const PRIORITY_LABELS: Record<SupportTicketPriority, string> = {
  CRITICAL: 'Critical',
  HIGH: 'High',
  MEDIUM: 'Medium',
  LOW: 'Low'
};

export const CATEGORY_LABELS: Record<SupportTicketCategory, string> = {
  TECHNICAL: 'Technical',
  BILLING: 'Billing',
  IT_INFRASTRUCTURE: 'IT / Infrastructure',
  GENERAL_SUPPORT: 'General Support'
};

export const TEAM_LABELS: Record<SupportTicketRoutedTeam, string> = {
  TECHNICAL: 'Technical',
  BILLING: 'Billing',
  IT: 'IT',
  SUPPORT: 'Support'
};

export const CLASSIFICATION_LABELS: Record<string, string> = {
  BUG: 'Bug',
  FEATURE: 'Feature',
  ANSWERABLE: 'Answerable'
};

export const SOURCE_LABELS: Record<SupportTicketSource, string> = {
  MANUAL: 'Manual',
  HELP_CHAT_ESCALATION: 'Help Chat',
  ACCOUNT_DELETION: 'Account deletion'
};

/** Account deletion requests get a visible label in the queue and detail. */
export const isAccountDeletionTicket = (
  ticket: { source?: SupportTicketSource | null } | null | undefined
): boolean => ticket?.source === SUPPORT_TICKET_SOURCE.ACCOUNT_DELETION;

export const ACCOUNT_DELETION_BADGE_STYLES =
  'bg-destructive/12 text-primary ring-destructive/35 dark:bg-destructive/20 dark:text-foreground dark:ring-destructive/40';

/** Query value for `assignedToUserId` when filtering tickets with no assignee. */
export const UNASSIGNED_ASSIGNEE_FILTER = 'unassigned' as const;

export const SUPPORT_TICKET_TRIAGE_TAB = {
  ALL: 'all',
  UNASSIGNED: 'unassigned',
  MINE: 'mine',
  CRITICAL: 'critical'
} as const;

export type SupportTicketTriageTab =
  (typeof SUPPORT_TICKET_TRIAGE_TAB)[keyof typeof SUPPORT_TICKET_TRIAGE_TAB];

/** Priority applied when the Critical triage tab is active. */
export const TRIAGE_CRITICAL_PRIORITY: SupportTicketPriority = 'CRITICAL';

export const SUPPORT_TICKET_TRIAGE_TAB_LABEL_KEYS: Record<
  SupportTicketTriageTab,
  string
> = {
  [SUPPORT_TICKET_TRIAGE_TAB.ALL]: 'queue.triageAll',
  [SUPPORT_TICKET_TRIAGE_TAB.UNASSIGNED]: 'queue.triageUnassigned',
  [SUPPORT_TICKET_TRIAGE_TAB.MINE]: 'queue.triageMine',
  [SUPPORT_TICKET_TRIAGE_TAB.CRITICAL]: 'queue.triageCritical'
};

/**
 * Badge palette is driven entirely by the tokens in `styles/figma-tokens.css`.
 * The hue lives in the leading dot and the ring; the label stays on a
 * high-contrast neutral so every pill is legible in both themes.
 */
export const SUPPORT_TICKET_BADGE_BASE =
  'inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-medium ring-1 ring-inset';

export const STATUS_STYLES: Record<SupportTicketStatus, string> = {
  OPEN: 'bg-dsp-stat-blue/12 text-primary ring-dsp-stat-blue/30 dark:bg-dsp-stat-blue/18 dark:text-foreground dark:ring-dsp-stat-blue/40',
  IN_PROGRESS:
    'bg-dsp-shift-yellow/14 text-primary ring-dsp-shift-yellow/35 dark:bg-dsp-shift-yellow/18 dark:text-foreground dark:ring-dsp-shift-yellow/40',
  WAITING_ON_USER:
    'bg-dsp-qa-messages-icon/12 text-primary ring-dsp-qa-messages-icon/30 dark:bg-dsp-qa-messages-icon/22 dark:text-foreground dark:ring-dsp-qa-messages-icon/40',
  RESOLVED:
    'bg-dsp-cta/12 text-primary ring-dsp-cta/30 dark:bg-dsp-cta/20 dark:text-foreground dark:ring-dsp-cta/40',
  CLOSED:
    'bg-muted text-muted-foreground ring-border dark:bg-muted/50 dark:text-foreground/70 dark:ring-border',
  REOPENED:
    'bg-accent-warm/16 text-primary ring-accent-warm/35 dark:bg-accent-warm/18 dark:text-foreground dark:ring-accent-warm/40'
};

export const STATUS_DOT_STYLES: Record<SupportTicketStatus, string> = {
  OPEN: 'bg-dsp-stat-blue',
  IN_PROGRESS: 'bg-dsp-shift-yellow',
  WAITING_ON_USER: 'bg-dsp-qa-messages-icon',
  RESOLVED: 'bg-dsp-cta',
  CLOSED: 'bg-muted-foreground',
  REOPENED: 'bg-accent-warm'
};

export const PRIORITY_STYLES: Record<SupportTicketPriority, string> = {
  CRITICAL:
    'bg-destructive/12 text-primary ring-destructive/35 dark:bg-destructive/20 dark:text-foreground dark:ring-destructive/40',
  HIGH: 'bg-accent-warm/16 text-primary ring-accent-warm/35 dark:bg-accent-warm/18 dark:text-foreground dark:ring-accent-warm/40',
  MEDIUM:
    'bg-dsp-shift-yellow/14 text-primary ring-dsp-shift-yellow/35 dark:bg-dsp-shift-yellow/18 dark:text-foreground dark:ring-dsp-shift-yellow/40',
  LOW: 'bg-muted text-muted-foreground ring-border dark:bg-muted/50 dark:text-foreground/70 dark:ring-border'
};

export const PRIORITY_DOT_STYLES: Record<SupportTicketPriority, string> = {
  CRITICAL: 'bg-destructive',
  HIGH: 'bg-accent-warm',
  MEDIUM: 'bg-dsp-shift-yellow',
  LOW: 'bg-muted-foreground'
};

export const DRAFT_STORAGE_KEY = 'rivergrand.support-ticket.create-draft';

/** Structured Help Chat escalation summaries belong in Description, not Conversation. */
const HELP_CHAT_SUMMARY_SECTION_RE =
  /(?:^|\n)\s*#{0,3}\s*(SUBJECT|ISSUE SUMMARY|ESCALATION REASON|CONVERSATION SUMMARY|METADATA)\s*:/i;

const SUBJECT_SECTION_RE = /#{0,6}\s*SUBJECT\s*:\s*/i;

const SECTION_AFTER_SUBJECT_RE =
  /#{0,6}\s*(?:ISSUE SUMMARY|ESCALATION REASON|CONVERSATION SUMMARY|METADATA)\s*:/i;

const stripMarkdownDecoration = (line: string): string =>
  line
    .replace(/^\s*(?:#{1,6}|[-*+>])\s*/, '')
    .replace(/(\*\*|__|[*_`])/g, '')
    .trim();

/**
 * Help Chat tickets summarised before the agent-side parser fix stored the whole
 * structured summary in `subject`. Show only the title line in headers and lists.
 */
export const toDisplaySubject = (
  subject: string | null | undefined
): string => {
  const raw = subject?.trim() ?? '';
  const header = raw.match(SUBJECT_SECTION_RE);
  if (!raw || !header || header.index === undefined) {
    return raw;
  }

  const prefix = stripMarkdownDecoration(raw.slice(0, header.index));
  let body = raw.slice(header.index + header[0].length);

  const nextSection = body.match(SECTION_AFTER_SUBJECT_RE);
  if (nextSection?.index !== undefined) {
    body = body.slice(0, nextSection.index);
  }

  const title =
    body.split('\n').map(stripMarkdownDecoration).find(Boolean) ?? '';

  return [prefix, title].filter(Boolean).join(' ').trim() || raw;
};

/** The subject already renders in the header, so drop it from the description body. */
export const toDisplayDescription = (
  description: string | null | undefined
): string => {
  const raw = description?.trim() ?? '';
  const header = raw.match(SUBJECT_SECTION_RE);
  if (!raw || !header || header.index === undefined) {
    return raw;
  }

  const body = raw.slice(header.index + header[0].length);
  const nextSection = body.match(SECTION_AFTER_SUBJECT_RE);
  if (nextSection?.index === undefined) {
    return raw;
  }

  return body.slice(nextSection.index).trim() || raw;
};

export const isHelpChatEscalationSummaryBody = (
  body: string | null | undefined,
  description?: string | null
): boolean => {
  const text = body?.trim() ?? '';
  if (!text) return false;

  const descriptionText = description?.trim() ?? '';
  if (descriptionText && text === descriptionText) {
    return true;
  }

  const matches = text.match(
    new RegExp(HELP_CHAT_SUMMARY_SECTION_RE.source, 'gi')
  );
  return (matches?.length ?? 0) >= 2;
};
