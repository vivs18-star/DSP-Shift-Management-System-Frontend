import moment from 'moment-timezone';

let preferredTimezone: string =
  (typeof Intl !== 'undefined' &&
    Intl.DateTimeFormat().resolvedOptions().timeZone) ||
  'UTC';

export function setPreferredTimezone(timezone: string): void {
  if (moment.tz.zone(timezone)) {
    preferredTimezone = timezone;
  }
}

export function getPreferredTimezone(): string {
  return preferredTimezone;
}

export function guessBrowserTimezone(): string {
  return moment.tz.guess() || 'UTC';
}
