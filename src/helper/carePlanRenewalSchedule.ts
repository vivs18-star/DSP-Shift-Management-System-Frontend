export interface ServerTimeMeta {
  nowEpochMs: number;
  timezoneOffsetMinutes: number;
}

/** Derive server-local clock from a snapshot taken when settings were fetched. */
export function getServerLocalNow(
  meta: ServerTimeMeta,
  clientFetchedAtMs: number,
  nowMs: number = Date.now()
): Date {
  const instant = meta.nowEpochMs + (nowMs - clientFetchedAtMs);
  const utc = instant + new Date().getTimezoneOffset() * 60_000;
  return new Date(utc + meta.timezoneOffsetMinutes * 60_000);
}

export function formatServerLocalTime(date: Date): string {
  return date.toLocaleTimeString('en-US', {
    hour: 'numeric',
    minute: '2-digit',
    second: '2-digit',
    hour12: true
  });
}

function formatCheckTime12h(hours: number, minutes: number): string {
  const period = hours >= 12 ? 'PM' : 'AM';
  const hour12 = hours % 12 || 12;
  return `${hour12}:${minutes.toString().padStart(2, '0')} ${period}`;
}

function parseCheckTimeMinutes(checkTime: string): number | null {
  const normalized = checkTime.trim().slice(0, 5);
  const match = /^(\d{1,2}):(\d{2})$/.exec(normalized);
  if (!match) return null;
  const hours = Number(match[1]);
  const minutes = Number(match[2]);
  if (hours > 23 || minutes > 59) return null;
  return hours * 60 + minutes;
}

export function getCarePlanRenewalScheduleHint(
  checkTime: string | undefined,
  serverNow: Date
): string {
  const checkMinutes = checkTime ? parseCheckTimeMinutes(checkTime) : null;
  if (checkMinutes === null) {
    return 'Set a daily check time to see when the next scan will run.';
  }

  const nowMinutes = serverNow.getHours() * 60 + serverNow.getMinutes();
  const checkLabel = formatCheckTime12h(
    Math.floor(checkMinutes / 60),
    checkMinutes % 60
  );

  if (checkMinutes === nowMinutes) {
    return `Daily check runs this minute (scheduled for ${checkLabel}).`;
  }

  let diffMinutes = checkMinutes - nowMinutes;
  let dayLabel = 'today';
  if (diffMinutes <= 0) {
    diffMinutes += 24 * 60;
    dayLabel = 'tomorrow';
  }

  const hours = Math.floor(diffMinutes / 60);
  const mins = diffMinutes % 60;
  const parts: string[] = [];
  if (hours > 0) parts.push(`${hours} hr${hours === 1 ? '' : 's'}`);
  if (mins > 0) parts.push(`${mins} min`);
  const duration = parts.join(' ') || 'less than 1 min';

  return `Next check in ${duration} (${dayLabel} at ${checkLabel}).`;
}
