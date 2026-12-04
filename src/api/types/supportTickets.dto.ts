export type SupportTicketUserSummary = {
  id: string;
  name: string | null;
  email: string | null;
};

export type SupportTicketAssignee = {
  id: string;
  /** `group` for Technical Support queue; omit/user for people. */
  kind?: 'user' | 'group';
  firstName: string | null;
  lastName: string | null;
  email: string | null;
  role: {
    id: string;
    name: string;
    slug: string;
  } | null;
};

export const SUPPORT_TICKET_STATUS = {
  OPEN: 'OPEN',
  IN_PROGRESS: 'IN_PROGRESS',
  WAITING_ON_USER: 'WAITING_ON_USER',
  RESOLVED: 'RESOLVED',
  CLOSED: 'CLOSED',
  REOPENED: 'REOPENED'
} as const;

export type SupportTicketStatus =
  (typeof SUPPORT_TICKET_STATUS)[keyof typeof SUPPORT_TICKET_STATUS];

export type SupportTicketPriority = 'CRITICAL' | 'HIGH' | 'MEDIUM' | 'LOW';

export type SupportTicketCategory =
  | 'TECHNICAL'
  | 'BILLING'
  | 'IT_INFRASTRUCTURE'
  | 'GENERAL_SUPPORT';

export type SupportTicketClassification = 'BUG' | 'FEATURE' | 'ANSWERABLE';

export const SUPPORT_TICKET_SOURCE = {
  MANUAL: 'MANUAL',
  HELP_CHAT_ESCALATION: 'HELP_CHAT_ESCALATION',
  /** In-app "Delete Account" request from Profile Settings. */
  ACCOUNT_DELETION: 'ACCOUNT_DELETION'
} as const;

export type SupportTicketSource =
  (typeof SUPPORT_TICKET_SOURCE)[keyof typeof SUPPORT_TICKET_SOURCE];

export type SupportTicketRoutedTeam =
  | 'TECHNICAL'
  | 'BILLING'
  | 'IT'
  | 'SUPPORT';

export type SupportTicketListItem = {
  id: string;
  ticketNumber: string;
  subject: string;
  status: SupportTicketStatus;
  priority: SupportTicketPriority;
  issueCategory: SupportTicketCategory | null;
  classification?: SupportTicketClassification | null;
  routedTeam: SupportTicketRoutedTeam | null;
  source: SupportTicketSource;
  /** Human label from the API (e.g. "Account deletion"). */
  sourceLabel?: string | null;
  requester: SupportTicketUserSummary | null;
  assignedTo: SupportTicketUserSummary | null;
  assignedToKind?: 'user' | 'group' | null;
  assignedToGroupId?: string | null;
  dsp: SupportTicketUserSummary | null;
  clientName: string | null;
  visitId: string | null;
  githubIssueNumber?: number | null;
  githubIssueUrl?: string | null;
  createdAt: string;
  updatedAt: string;
  resolvedAt: string | null;
  closedAt: string | null;
};

export type SupportTicketMessage = {
  id: string;
  body: string;
  isInternal: boolean;
  author: SupportTicketUserSummary | null;
  attachments: SupportTicketAttachment[];
  createdAt: string;
};

export type SupportTicketInternalNote = {
  id: string;
  body: string;
  author: SupportTicketUserSummary | null;
  attachments: SupportTicketAttachment[];
  createdAt: string;
};

export type SupportTicketAttachment = {
  id: string;
  fileId: string;
  originalFilename: string | null;
  mimeType: string | null;
  byteSize: number | null;
  uploadedBy: SupportTicketUserSummary | null;
  createdAt: string;
};

export type SupportTicketEvent = {
  id: string;
  eventType: string;
  message: string;
  actor: SupportTicketUserSummary | null;
  metadata: Record<string, unknown> | null;
  createdAt: string;
};

export type SupportTicketDetail = SupportTicketListItem & {
  description: string | null;
  createdBy: SupportTicketUserSummary | null;
  patientId: string | null;
  helpChatSessionId: string | null;
  helpChatHandoffActive?: boolean;
  escalationReason: string | null;
  conclusion: string | null;
  reopenedAt: string | null;
  messages: SupportTicketMessage[];
  internalNotes?: SupportTicketInternalNote[];
  attachments: SupportTicketAttachment[];
  events: SupportTicketEvent[];
};

export type SupportTicketHelpChatMessage = {
  id: string;
  role: 'USER' | 'ASSISTANT' | 'SYSTEM';
  content: string;
  agentName?: string | null;
  grounded?: boolean;
  toolsUsed?: string[] | null;
  escalated?: boolean;
  supportTicket?: {
    localId: string;
    ticketNumber: string;
  } | null;
  createdAt: string;
};

export type SupportTicketHelpChatTranscript = {
  sessionId: string;
  messages: SupportTicketHelpChatMessage[];
};

export type SupportTicketListResponse = {
  items: SupportTicketListItem[];
  total: number;
  page: number;
  limit: number;
};

export type CreateSupportTicketPayload = {
  subject: string;
  description: string;
  issueCategory: SupportTicketCategory;
  priority?: SupportTicketPriority;
  requesterUserId?: string;
  dspUserId?: string;
  patientId?: string;
  visitId?: string;
};

export type ListSupportTicketsParams = {
  search?: string;
  status?: SupportTicketStatus;
  priority?: SupportTicketPriority;
  issueCategory?: SupportTicketCategory;
  routedTeam?: SupportTicketRoutedTeam;
  source?: SupportTicketSource;
  assignedToUserId?: string;
  requesterUserId?: string;
  page?: number;
  limit?: number;
  sortBy?: 'createdAt' | 'updatedAt' | 'priority' | 'status' | 'ticketNumber';
  sortOrder?: 'ASC' | 'DESC';
};

export type UpdateSupportTicketPayload = {
  status?: SupportTicketStatus;
  priority?: SupportTicketPriority;
  issueCategory?: SupportTicketCategory;
  conclusion?: string;
};

export type AssignSupportTicketPayload = {
  assignedToUserId?: string | null;
  assignedToGroupId?: string | null;
};
