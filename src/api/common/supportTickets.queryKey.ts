export const supportTicketsQueryKeyMap = {
  list: (params: Record<string, unknown>) =>
    ['support-tickets', 'list', params] as const,
  detail: (id: string) => ['support-tickets', 'detail', id] as const,
  assignees: () => ['support-tickets', 'assignees'] as const,
  requesters: () => ['support-tickets', 'requesters'] as const,
  helpChat: (id: string) => ['support-tickets', 'help-chat', id] as const
};
