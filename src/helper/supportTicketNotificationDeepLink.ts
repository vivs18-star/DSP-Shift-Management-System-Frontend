const SUPPORT_TICKET_DEEP_LINK_RE =
  /<!--rg-ticket:([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})-->/i;

const SUPPORT_TICKET_CHANNEL_RE =
  /^st:([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})$/i;

export function extractSupportTicketIdFromMessage(
  message: string | null | undefined
): string | null {
  if (!message) return null;
  const match = message.match(SUPPORT_TICKET_DEEP_LINK_RE);
  return match?.[1] ?? null;
}

export function extractSupportTicketIdFromChannel(
  channel: string | null | undefined
): string | null {
  if (!channel) return null;
  const match = channel.match(SUPPORT_TICKET_CHANNEL_RE);
  return match?.[1] ?? null;
}

export function extractSupportTicketIdFromNotification(notification: {
  channel?: string | null;
  message?: string | null;
}): string | null {
  return (
    extractSupportTicketIdFromChannel(notification.channel) ??
    extractSupportTicketIdFromMessage(notification.message)
  );
}

export function stripSupportTicketDeepLink(message: string): string {
  return message.replace(SUPPORT_TICKET_DEEP_LINK_RE, '').trimEnd();
}
