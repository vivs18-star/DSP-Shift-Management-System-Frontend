const FORM_TEMPLATE_DEEP_LINK_RE =
  /<!--rg-form-template:([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})-->/i;

const FORM_TEMPLATE_CHANNEL_RE =
  /^form:([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})$/i;

export function extractFormTemplateIdFromNotification(notification: {
  channel?: string | null;
  message?: string | null;
}): string | null {
  const channelMatch = notification.channel?.match(FORM_TEMPLATE_CHANNEL_RE);
  if (channelMatch?.[1]) return channelMatch[1];

  const messageMatch = notification.message?.match(FORM_TEMPLATE_DEEP_LINK_RE);
  return messageMatch?.[1] ?? null;
}

export function stripFormTemplateDeepLink(message: string): string {
  return message.replace(FORM_TEMPLATE_DEEP_LINK_RE, '').trimEnd();
}
