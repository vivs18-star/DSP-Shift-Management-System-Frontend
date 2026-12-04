/**
 * Client-side helpers to add a Unity event to personal calendars.
 * Titles are prefixed with "U-" for personal calendar copies.
 * Description is omitted from Google/Outlook URLs (query-string leakage).
 */

export type CalendarExportEvent = {
  id?: string;
  title: string;
  description?: string | null;
  location?: string | null;
  /** ISO timestamp */
  startsAt: string;
  /** ISO timestamp */
  endsAt: string;
  isAllDay: boolean;
  /** Minutes before start; null/undefined = none. Included in .ics VALARM only. */
  reminder1Minutes?: number | null;
  reminder2Minutes?: number | null;
};

const pad = (n: number) => String(n).padStart(2, '0');

export function withPersonalCalendarPrefix(title: string): string {
  const trimmed = title.trim();
  if (!trimmed) return 'U-Event';
  return trimmed.startsWith('U-') ? trimmed : `U-${trimmed}`;
}

function toUtcStamp(iso: string): string {
  const d = new Date(iso);
  return (
    `${d.getUTCFullYear()}${pad(d.getUTCMonth() + 1)}${pad(d.getUTCDate())}` +
    `T${pad(d.getUTCHours())}${pad(d.getUTCMinutes())}${pad(d.getUTCSeconds())}Z`
  );
}

function toUtcDateOnly(iso: string): string {
  const d = new Date(iso);
  return `${d.getUTCFullYear()}${pad(d.getUTCMonth() + 1)}${pad(d.getUTCDate())}`;
}

/** All-day DTEND / Google end date is exclusive. */
function allDayEndExclusive(iso: string): string {
  const d = new Date(iso);
  const exclusive = new Date(
    Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate() + 1)
  );
  return `${exclusive.getUTCFullYear()}${pad(exclusive.getUTCMonth() + 1)}${pad(exclusive.getUTCDate())}`;
}

function escapeIcsText(value: string): string {
  return value
    .replace(/\\/g, '\\\\')
    .replace(/;/g, '\\;')
    .replace(/,/g, '\\,')
    .replace(/\r\n/g, '\\n')
    .replace(/\n/g, '\\n')
    .replace(/\r/g, '\\n');
}

export function buildGoogleCalendarUrl(event: CalendarExportEvent): string {
  const title = withPersonalCalendarPrefix(event.title);
  const params = new URLSearchParams({
    action: 'TEMPLATE',
    text: title
  });

  if (event.isAllDay) {
    params.set(
      'dates',
      `${toUtcDateOnly(event.startsAt)}/${allDayEndExclusive(event.endsAt)}`
    );
  } else {
    params.set(
      'dates',
      `${toUtcStamp(event.startsAt)}/${toUtcStamp(event.endsAt)}`
    );
  }

  if (event.location?.trim()) {
    params.set('location', event.location.trim());
  }

  return `https://calendar.google.com/calendar/render?${params.toString()}`;
}

export function buildOutlookCalendarUrl(event: CalendarExportEvent): string {
  const title = withPersonalCalendarPrefix(event.title);
  const params = new URLSearchParams({
    path: '/calendar/action/compose',
    rru: 'addevent',
    subject: title
  });

  if (event.isAllDay) {
    // Outlook deeplink expects ISO; use date-only midnights in UTC for all-day.
    const startDay = toUtcDateOnly(event.startsAt);
    const endDay = allDayEndExclusive(event.endsAt);
    params.set(
      'startdt',
      `${startDay.slice(0, 4)}-${startDay.slice(4, 6)}-${startDay.slice(6, 8)}`
    );
    params.set(
      'enddt',
      `${endDay.slice(0, 4)}-${endDay.slice(4, 6)}-${endDay.slice(6, 8)}`
    );
    params.set('allday', 'true');
  } else {
    params.set('startdt', new Date(event.startsAt).toISOString());
    params.set('enddt', new Date(event.endsAt).toISOString());
  }

  if (event.location?.trim()) {
    params.set('location', event.location.trim());
  }

  return `https://outlook.live.com/calendar/0/deeplink/compose?${params.toString()}`;
}

export function buildSingleEventIcs(event: CalendarExportEvent): string {
  const title = withPersonalCalendarPrefix(event.title);
  const uid = `${event.id ?? crypto.randomUUID()}@rivergrand`;
  const stamp = toUtcStamp(new Date().toISOString());
  const lines: string[] = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//RiverGrand//Events//EN',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    'BEGIN:VEVENT',
    `UID:${uid}`,
    `DTSTAMP:${stamp}`
  ];

  if (event.isAllDay) {
    lines.push(`DTSTART;VALUE=DATE:${toUtcDateOnly(event.startsAt)}`);
    lines.push(`DTEND;VALUE=DATE:${allDayEndExclusive(event.endsAt)}`);
  } else {
    lines.push(`DTSTART:${toUtcStamp(event.startsAt)}`);
    lines.push(`DTEND:${toUtcStamp(event.endsAt)}`);
  }

  lines.push(`SUMMARY:${escapeIcsText(title)}`);
  if (event.location?.trim()) {
    lines.push(`LOCATION:${escapeIcsText(event.location.trim())}`);
  }

  // Google/Outlook "add event" web links cannot set custom reminders.
  // .ics VALARM is supported by Apple Calendar, Outlook desktop import, Google import, etc.
  for (const minutes of [event.reminder1Minutes, event.reminder2Minutes]) {
    if (minutes === null || minutes === undefined) continue;
    if (!Number.isFinite(minutes) || minutes < 0) continue;
    lines.push('BEGIN:VALARM');
    lines.push('ACTION:DISPLAY');
    lines.push(`DESCRIPTION:${escapeIcsText(title)}`);
    lines.push(`TRIGGER:-PT${Math.floor(minutes)}M`);
    lines.push('END:VALARM');
  }

  lines.push('END:VEVENT', 'END:VCALENDAR');
  return lines.join('\r\n');
}

export function downloadEventIcs(event: CalendarExportEvent): void {
  const content = buildSingleEventIcs(event);
  const blob = new Blob([content], {
    type: 'text/calendar;charset=utf-8'
  });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  const safeName = withPersonalCalendarPrefix(event.title)
    .replace(/[^\w-]+/g, '_')
    .slice(0, 60);
  anchor.href = url;
  anchor.download = `${safeName || 'event'}.ics`;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(url);
}
