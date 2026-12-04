export type HelpChatSessionStatus = 'ACTIVE' | 'ENDED';

export type HelpChatMessageRole = 'USER' | 'ASSISTANT' | 'SYSTEM' | 'STAFF';

export type HelpChatSupportTicketDTO = {
  localId: string;
  ticketNumber: string;
};

export type HelpChatMessageDTO = {
  id: string;
  role: HelpChatMessageRole;
  content: string;
  authorUserId?: string | null;
  agentName?: string | null;
  requiresConfirmation?: boolean | null;
  grounded?: boolean;
  toolsUsed?: string[] | null;
  escalated?: boolean;
  supportTicket?: HelpChatSupportTicketDTO | null;
  createdAt: string;
};

export type HelpChatLiveMessageDTO = {
  id: string;
  body: string;
  isInternal: boolean;
  author: {
    id: string;
    name: string | null;
    email: string | null;
  } | null;
  createdAt: string;
};

export type HelpChatSessionDTO = {
  sessionId: string;
  status: HelpChatSessionStatus;
  humanHandoffActive?: boolean;
  supportTicketId?: string | null;
  supportTicket?: HelpChatSupportTicketDTO | null;
  liveMessages?: HelpChatLiveMessageDTO[];
  starterPrompts: string[];
  created?: boolean;
  messages?: HelpChatMessageDTO[];
};

export type HelpChatSessionListItemDTO = {
  sessionId: string;
  status: HelpChatSessionStatus;
  humanHandoffActive: boolean;
  supportTicketId: string | null;
  startedAt: string;
  endedAt: string | null;
  lastMessageAt: string | null;
  preview: string | null;
};

export type HelpChatSendMessageResponse = {
  humanHandoffActive?: boolean;
  supportTicketId?: string | null;
  liveMessage?: HelpChatLiveMessageDTO | null;
  userMessage: HelpChatMessageDTO | null;
  assistantMessage: HelpChatMessageDTO | null;
};

export type HelpChatLiveSupportResponse = {
  sessionId: string;
  status: HelpChatSessionStatus;
  humanHandoffActive: boolean;
  supportTicketId: string | null;
  supportTicket: HelpChatSupportTicketDTO | null;
  liveMessages: HelpChatLiveMessageDTO[];
  alreadyLive: boolean;
  messages: HelpChatMessageDTO[];
  userMessage?: HelpChatMessageDTO | null;
  assistantMessage?: HelpChatMessageDTO | null;
};

export type HelpChatStatusDTO = {
  enabled: boolean;
};
