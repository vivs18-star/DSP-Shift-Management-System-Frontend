export const aiAssistQueryKeyMap = {
  stats: () => ['ai-assist', 'stats'] as const,
  activity: (page?: number, limit?: number) =>
    ['ai-assist', 'activity', page, limit] as const,
  queue: (params: object) => ['ai-assist', 'queue', params] as const,
  detail: (id: string) => ['ai-assist', 'suggestion', id] as const,
  assignees: () => ['ai-assist', 'assignees'] as const,
  checklistJobs: () => ['ai-assist', 'client-checklist', 'jobs'] as const,
  checklistJobsActive: () =>
    ['ai-assist', 'client-checklist', 'jobs', 'active'] as const,
  checklistJob: (jobId: string) =>
    ['ai-assist', 'client-checklist', 'jobs', 'detail', jobId] as const,
  checklistJobLatest: (clientId: string, fileId: string) =>
    [
      'ai-assist',
      'client-checklist',
      'jobs',
      'latest',
      clientId,
      fileId
    ] as const
};
