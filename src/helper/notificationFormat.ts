import { stripActionCenterDeepLink } from '@/helper/actionCenterNotificationDeepLink';
import { stripBlackoutExceptionDeepLink } from '@/helper/blackoutExceptionNotificationDeepLink';
import { stripFormTemplateDeepLink } from '@/helper/formNotificationDeepLink';
import { stripSupportTicketDeepLink } from '@/helper/supportTicketNotificationDeepLink';
import i18n from '@/i18n';

export const SHIFT_RUNNING_EVENTS = [
  'SHIFT_IS_RUNNING',
  'SHIFT_RUNNING_REMINDER'
] as const;

export function formatDurationFromMinutes(totalMinutes: number): string {
  const minutes = Math.max(0, Math.floor(totalMinutes));

  if (minutes < 60) {
    return `${minutes} min`;
  }

  const days = Math.floor(minutes / (24 * 60));
  const hours = Math.floor((minutes % (24 * 60)) / 60);
  const mins = minutes % 60;

  const parts: string[] = [];
  if (days > 0) parts.push(`${days}d`);
  if (hours > 0) parts.push(`${hours}h`);
  if (mins > 0) parts.push(`${mins}m`);

  return parts.join(' ');
}

export function buildShiftRunningMessage(
  clientName: string,
  elapsedMinutes: number
): string {
  const name =
    clientName.trim() ||
    i18n.t('shiftRunning.clientFallback', { ns: 'notifications' });
  const duration = formatDurationFromMinutes(elapsedMinutes);
  return i18n.t('shiftRunning.message', {
    ns: 'notifications',
    clientName: name,
    duration
  });
}

export function isShiftRunningNotification(
  event?: string,
  title?: string,
  message?: string
): boolean {
  if (event && (SHIFT_RUNNING_EVENTS as readonly string[]).includes(event)) {
    return true;
  }

  if (
    title &&
    /shift\s*(alert|running)|turno\s*(en curso|activo)/i.test(title)
  ) {
    return true;
  }

  return (
    !!message &&
    (/has been running for/i.test(message) ||
      /lleva .+ en curso/i.test(message) ||
      /está actualmente en curso/i.test(message))
  );
}

function extractClientNameFromMessage(message: string): string | undefined {
  const englishMatch = message.match(/shift with (.+?) has been running/i);
  if (englishMatch?.[1]) {
    return englishMatch[1].trim();
  }

  const spanishMatch = message.match(/turno con (.+?) lleva/i);
  return spanishMatch?.[1]?.trim();
}

function parseDurationToMinutes(duration: string): number | null {
  const trimmed = duration.trim().replace(/\.$/, '');

  const plainMinutesWord = trimmed.match(/^(\d+)\s*minutes?$/i);
  if (plainMinutesWord) return parseInt(plainMinutesWord[1], 10);

  const plainMinutes = trimmed.match(/^(\d+)\s*min$/i);
  if (plainMinutes) return parseInt(plainMinutes[1], 10);

  const compactMinutesOnly = trimmed.match(/^(\d+)m$/i);
  if (compactMinutesOnly) return parseInt(compactMinutesOnly[1], 10);

  const days = trimmed.match(/(\d+)d/)?.[1];
  const hours = trimmed.match(/(\d+)h/)?.[1];
  const mins = trimmed.match(/(\d+)m/)?.[1];

  if (!days && !hours && !mins) return null;

  return (
    (days ? parseInt(days, 10) * 24 * 60 : 0) +
    (hours ? parseInt(hours, 10) * 60 : 0) +
    (mins ? parseInt(mins, 10) : 0)
  );
}

function extractDurationFromMessage(message: string): string | null {
  const englishMatch = message.match(/running for (.+?)(?:\.|$)/i);
  if (englishMatch?.[1]) {
    return englishMatch[1].trim();
  }

  const spanishMatch = message.match(/lleva (.+?) en curso/i);
  return spanishMatch?.[1]?.trim() ?? null;
}

export function formatNotificationForDisplay(notification: {
  title?: string;
  message?: string;
  event?: string;
}): { title: string; message: string } {
  const title = notification.title ?? '';
  const rawMessage = notification.message ?? '';
  const message = stripFormTemplateDeepLink(
    stripBlackoutExceptionDeepLink(
      stripActionCenterDeepLink(stripSupportTicketDeepLink(rawMessage))
    )
  );
  const event = notification.event;

  if (!isShiftRunningNotification(event, title, message)) {
    return { title, message };
  }

  const shiftTitle = i18n.t('shiftRunning.title', { ns: 'notifications' });
  const clientName = extractClientNameFromMessage(message);
  const durationText = extractDurationFromMessage(message);
  const parsedMinutes = durationText
    ? parseDurationToMinutes(durationText)
    : null;

  if (parsedMinutes !== null) {
    return {
      title: shiftTitle,
      message: buildShiftRunningMessage(
        clientName ??
          i18n.t('shiftRunning.clientFallback', { ns: 'notifications' }),
        parsedMinutes
      )
    };
  }

  if (/shift is running|está actualmente en curso/i.test(message)) {
    return {
      title: shiftTitle,
      message: clientName
        ? buildShiftRunningMessage(clientName, 0)
        : i18n.t('shiftRunning.messageInProgress', { ns: 'notifications' })
    };
  }

  return {
    title: shiftTitle,
    message
  };
}
