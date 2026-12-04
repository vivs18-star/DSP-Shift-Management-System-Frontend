const BLACKOUT_EXCEPTION_DEEP_LINK_RE =
  /<!--rg-blackout-exception:([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})-->/i;

export function extractBlackoutExceptionIdFromNotification(notification: {
  message?: string | null;
}): string | null {
  if (!notification.message) return null;
  const match = notification.message.match(BLACKOUT_EXCEPTION_DEEP_LINK_RE);
  return match?.[1] ?? null;
}

/** Hide deep-link markers from notification UI; keep them in stored message for routing. */
export function stripBlackoutExceptionDeepLink(message: string): string {
  return message.replace(BLACKOUT_EXCEPTION_DEEP_LINK_RE, '').trimEnd();
}
