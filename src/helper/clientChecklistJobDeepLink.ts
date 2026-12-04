const UUID = '[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}';

/** Matches backend `clientChecklistJobChannel` (`ccj:<clientId>:<jobId>`). */
const CLIENT_CHECKLIST_JOB_CHANNEL_RE = new RegExp(
  `^ccj:(${UUID}):(${UUID})$`,
  'i'
);

export const CLIENT_CHECKLIST_JOB_QUERY_PARAM = 'checklistJob';

export type ClientChecklistJobLink = { clientId: string; jobId: string };

export function clientChecklistJobPath(
  clientId: string,
  jobId: string
): string {
  return `/admin/client-management/${clientId}/edit?${CLIENT_CHECKLIST_JOB_QUERY_PARAM}=${encodeURIComponent(jobId)}`;
}

export function extractClientChecklistJobFromNotification(notification: {
  channel?: string | null;
}): ClientChecklistJobLink | null {
  const match = notification.channel?.match(CLIENT_CHECKLIST_JOB_CHANNEL_RE);
  if (!match) return null;
  return { clientId: match[1], jobId: match[2] };
}
