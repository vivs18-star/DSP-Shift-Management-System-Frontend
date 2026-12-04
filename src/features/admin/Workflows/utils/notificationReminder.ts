/**
 * Workflow reminder helpers (UnityDspAPI#211). These mirror
 * `src/modules/workflow/utils/notification-reminder.util.ts` in the API so
 * the builder rejects the same configurations the API would reject on save.
 *
 * Step properties involved:
 * - SCHEDULE: `stopCondition`, `stopField`, `stopAt`, `stopAfterCount`,
 *   `tagOverrides[]` ({ tagId, repeatIntervalMinutes }) — the first matching
 *   tag on the record changes the repeat frequency.
 * - CREATE_NOTIFICATION: `tagOverrides[]` ({ tagId, templateId }) — recipients
 *   with a matching tag get a different notification template.
 */

export const REMINDER_STOP_CONDITIONS = [
  'UNTIL_FIELD_FILLED',
  'AFTER_N_TIMES',
  'AT_DATETIME'
] as const;

export type ReminderStopCondition = (typeof REMINDER_STOP_CONDITIONS)[number];

export type NotificationTagOverride = {
  tagId: string;
  templateId?: string;
  repeatIntervalMinutes?: number | string;
};

export type TagOverrideValidationError =
  | 'notList'
  | 'needsTag'
  | 'invalidTemplate'
  | 'invalidInterval'
  | 'duplicateTag'
  | 'needsTemplate'
  | 'needsInterval';

export type ReminderStopValidationError =
  | 'unsupported'
  | 'needsField'
  | 'needsDateTime'
  | 'needsCount';

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const asTrimmedString = (value: unknown): string =>
  typeof value === 'string' ? value.trim() : '';

const isBlank = (value: unknown) =>
  value === undefined ||
  value === null ||
  (typeof value === 'string' && value.trim() === '');

export function isReminderStopCondition(
  value: unknown
): value is ReminderStopCondition {
  return (
    typeof value === 'string' &&
    (REMINDER_STOP_CONDITIONS as readonly string[]).includes(value)
  );
}

/** Reads `props.tagOverrides` for editing; keeps rows without a tag yet. */
export function readTagOverrides(raw: unknown): NotificationTagOverride[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter(
      (entry): entry is Record<string, unknown> =>
        !!entry && typeof entry === 'object'
    )
    .map((entry) => {
      const templateId = asTrimmedString(entry.templateId);
      const interval = entry.repeatIntervalMinutes;
      return {
        tagId: asTrimmedString(entry.tagId),
        ...(templateId ? { templateId } : {}),
        ...(isBlank(interval)
          ? {}
          : { repeatIntervalMinutes: interval as number | string })
      };
    });
}

/**
 * Validates tag overrides like the API does, plus builder-only checks:
 * a tag may appear once, and each row needs the value it exists to override
 * (`template` for alerts, `interval` for schedules).
 */
export function validateTagOverrides(
  raw: unknown,
  requires?: 'template' | 'interval'
): TagOverrideValidationError | null {
  if (raw === undefined || raw === null) return null;
  if (!Array.isArray(raw)) return 'notList';
  const seen = new Set<string>();
  for (const entry of raw) {
    if (!entry || typeof entry !== 'object') return 'needsTag';
    const record = entry as Record<string, unknown>;
    const tagId = asTrimmedString(record.tagId);
    if (!tagId || !UUID_PATTERN.test(tagId)) return 'needsTag';
    if (seen.has(tagId)) return 'duplicateTag';
    seen.add(tagId);

    const templateId = asTrimmedString(record.templateId);
    if (templateId && !UUID_PATTERN.test(templateId)) {
      return 'invalidTemplate';
    }
    if (!isBlank(record.repeatIntervalMinutes)) {
      const interval = Number(record.repeatIntervalMinutes);
      if (!Number.isFinite(interval) || interval <= 0) {
        return 'invalidInterval';
      }
    }
    if (requires === 'template' && !templateId) return 'needsTemplate';
    if (requires === 'interval' && isBlank(record.repeatIntervalMinutes)) {
      return 'needsInterval';
    }
  }
  return null;
}

/** Mirrors `validateReminderStopConfig` in the API. */
export function validateReminderStopConfig(
  props: Record<string, unknown>
): ReminderStopValidationError | null {
  if (isBlank(props.stopCondition)) return null;
  const condition = asTrimmedString(props.stopCondition).toUpperCase();
  if (!isReminderStopCondition(condition)) return 'unsupported';

  switch (condition) {
    case 'UNTIL_FIELD_FILLED':
      return asTrimmedString(props.stopField) ? null : 'needsField';
    case 'AT_DATETIME': {
      const raw = asTrimmedString(props.stopAt);
      const date = raw ? new Date(raw) : null;
      return date && !Number.isNaN(date.getTime()) ? null : 'needsDateTime';
    }
    case 'AFTER_N_TIMES': {
      const count = Number(props.stopAfterCount);
      return (Number.isInteger(count) && count > 0) ||
        Number(props.maxAttempts) > 0
        ? null
        : 'needsCount';
    }
    default:
      return 'unsupported';
  }
}

/**
 * Properties to merge when the stop condition changes: clears the inputs that
 * belong to the other conditions so stale values are not saved.
 */
export function stopConditionPatch(
  condition: ReminderStopCondition | ''
): Record<string, unknown> {
  return {
    stopCondition: condition,
    ...(condition === 'UNTIL_FIELD_FILLED' ? {} : { stopField: '' }),
    ...(condition === 'AT_DATETIME' ? {} : { stopAt: '' }),
    ...(condition === 'AFTER_N_TIMES' ? {} : { stopAfterCount: '' })
  };
}

/**
 * Targets whose reminder stop field is read from another record (shift
 * workflows run against the visit), matching `isReminderStopFieldAllowed`.
 */
export function reminderStopFieldTarget(targetObject: string): string {
  return targetObject === 'SHIFT' || targetObject === 'SHIFT_DOCUMENTATION'
    ? 'VISIT'
    : targetObject;
}

const pad = (value: number) => String(value).padStart(2, '0');

/** ISO string → `YYYY-MM-DDTHH:mm` in local time for `<input type="datetime-local">`. */
export function isoToDateTimeLocal(value: unknown): string {
  const raw = asTrimmedString(value);
  if (!raw) return '';
  const date = new Date(raw);
  if (Number.isNaN(date.getTime())) return '';
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(
    date.getDate()
  )}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

/** `<input type="datetime-local">` value (local time) → ISO string. */
export function dateTimeLocalToIso(value: string): string {
  if (!value) return '';
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? '' : date.toISOString();
}
