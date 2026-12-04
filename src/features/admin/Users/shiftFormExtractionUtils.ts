            import { SHIFT_STATUS } from '@constant/index';
import moment from 'moment-timezone';

import {
  INTERVAL_FIELD_KEYS,
  REQUIRED_SHIFT_FORM_SCALAR_KEYS,
  STANDARD_SCALAR_FIELD_ORDER,
  type ShiftFormIntervalEntry
} from './shiftFormExtractionConfig';
import { isChecklistExtractionField } from './shiftFormExtractionLabels';

import type {
  ExtractedShiftFormFieldDTO,
  ShiftFormExtractionDTO
} from '@api/types/shiftForm.dto';

/** Synthetic key for shift-level overlap errors in field error maps. */
export const SHIFT_OVERLAP_ERROR_KEY = 'shift_overlap';

/** Synthetic key when an identical shift already exists. */
export const SHIFT_DUPLICATE_ERROR_KEY = 'shift_duplicate';

export type ExistingShiftForValidation = {
  startedAt?: string;
  endedAt?: string;
  status?: string;
  dateOfService?: string;
};

export function isShiftFormScalarField(key: string): boolean {
  return !isChecklistExtractionField(key);
}

export function isShiftFormFieldRequired(key: string): boolean {
  return REQUIRED_SHIFT_FORM_SCALAR_KEYS.has(key);
}

function coerceBoolean(value: unknown): boolean {
  if (value === true || value === 1) return true;
  if (typeof value === 'string') {
    const normalized = value.trim().toLowerCase();
    return ['true', 'yes', 'y', '1', 'checked', 'x'].includes(normalized);
  }
  return false;
}

export function getIntervalEntries(
  field: ExtractedShiftFormFieldDTO
): ShiftFormIntervalEntry[] {
  const raw = field.values?.entries;
  if (!Array.isArray(raw)) return [];

  return raw
    .map((entry) => {
      if (!entry || typeof entry !== 'object') return null;
      const record = entry as Record<string, unknown>;
      const startTime =
        typeof record.startTime === 'string' ? record.startTime.trim() : '';
      const endTime =
        typeof record.endTime === 'string' ? record.endTime.trim() : '';
      if (!startTime && !endTime) return null;
      return {
        id:
          typeof record.id === 'string' && record.id.trim()
            ? record.id
            : crypto.randomUUID(),
        startTime,
        endTime
      };
    })
    .filter((entry): entry is ShiftFormIntervalEntry => entry !== null);
}

export function formatIntervalEntriesDisplay(
  field: ExtractedShiftFormFieldDTO
): string {
  const entries = getIntervalEntries(field);
  if (entries.length === 0) {
    if (field.value == null || field.value === '') return '—';
    return String(field.value);
  }

  return entries
    .map((entry) => `${entry.startTime || '?'} – ${entry.endTime || '?'}`)
    .join('; ');
}

function parseTimeToMinutes(time: string): number | null {
  const match = /^(\d{1,2}):(\d{2})$/.exec(time.trim());
  if (!match) return null;
  const hours = Number(match[1]);
  const minutes = Number(match[2]);
  if (hours > 23 || minutes > 59) return null;
  return hours * 60 + minutes;
}

function normalizeTimeToHHMM(time: string): string {
  const match = /^(\d{1,2}):(\d{2})$/.exec(time.trim());
  if (!match) return time.trim();
  return `${match[1].padStart(2, '0')}:${match[2]}`;
}

/** Matches `08:49 – 08:59`, `13:00-14:00`, and `13:00 to 13:30` (PDF hint format). */
const TIME_RANGE_IN_TEXT_PATTERN =
  /(\d{1,2}:\d{2})\s*(?:[–—-]|\bto\b)\s*(\d{1,2}:\d{2})/gi;

export function parseIntervalEntriesFromValueText(
  value: unknown
): ShiftFormIntervalEntry[] {
  if (value == null) return [];
  const text = String(value).trim();
  if (!text) return [];

  const entries: ShiftFormIntervalEntry[] = [];
  for (const match of text.matchAll(TIME_RANGE_IN_TEXT_PATTERN)) {
    entries.push({
      id: crypto.randomUUID(),
      startTime: normalizeTimeToHHMM(match[1]),
      endTime: normalizeTimeToHHMM(match[2])
    });
  }
  return entries;
}

export function isDurationOnlyIntervalValue(value: unknown): boolean {
  if (value == null) return false;
  const text = String(value).trim().toLowerCase();
  if (!text) return false;
  if (parseIntervalEntriesFromValueText(value).length > 0) return false;
  return /(\d+(?:\.\d+)?)\s*(min(?:ute)?s?|hrs?|hours?)\b/.test(text);
}

export function validateIntervalFieldFormat(
  field: ExtractedShiftFormFieldDTO,
  formatMessage: string
): string | null {
  const entries = getIntervalEntries(field);
  if (entries.length > 0) return null;

  const value = String(field.value ?? '').trim();
  if (!value) return null;

  if (parseIntervalEntriesFromValueText(value).length > 0) {
    return null;
  }

  return formatMessage;
}

export function normalizeExtractionIntervalFields(
  extraction: ShiftFormExtractionDTO
): ShiftFormExtractionDTO {
  let nextExtraction = extraction;

  for (const key of INTERVAL_FIELD_KEYS) {
    const field = nextExtraction.fields.find((item) => item.key === key);
    if (!field || getIntervalEntries(field).length > 0) continue;

    const parsedEntries = parseIntervalEntriesFromValueText(field.value);
    if (parsedEntries.length === 0) continue;

    nextExtraction = updateExtractionField(nextExtraction, key, () =>
      applyIntervalFieldEntries(field, parsedEntries)
    );
  }

  return nextExtraction;
}

export function getFirstShiftFormValidationError(
  errors: Record<string, string>
): string | null {
  const keys = Object.keys(errors);
  if (keys.length === 0) return null;
  if (errors.end_time) return errors.end_time;
  if (errors[SHIFT_DUPLICATE_ERROR_KEY]) {
    return errors[SHIFT_DUPLICATE_ERROR_KEY];
  }
  if (errors[SHIFT_OVERLAP_ERROR_KEY]) {
    return errors[SHIFT_OVERLAP_ERROR_KEY];
  }
  return errors[keys[0]] ?? null;
}

export function normalizeExtractionDate(raw: unknown): string | null {
  if (typeof raw !== 'string' || !raw.trim()) return null;
  const value = raw.trim();
  const iso = moment(value, 'YYYY-MM-DD', true);
  if (iso.isValid()) return iso.format('YYYY-MM-DD');
  const us = moment(value, 'MM/DD/YYYY', true);
  if (us.isValid()) return us.format('YYYY-MM-DD');
  const loose = moment(value, ['M/D/YYYY', 'MMM D, YYYY'], true);
  if (loose.isValid()) return loose.format('YYYY-MM-DD');
  return null;
}

/** HTML `<input type="date">` requires YYYY-MM-DD. */
export function formatExtractionDateForInput(raw: unknown): string {
  return normalizeExtractionDate(raw) ?? '';
}

const EXTRACTION_DATE_FIELD_KEYS = new Set(['date', 'date_signed']);

export function normalizeExtractionDateFields(
  extraction: ShiftFormExtractionDTO
): ShiftFormExtractionDTO {
  let nextExtraction = extraction;

  for (const key of EXTRACTION_DATE_FIELD_KEYS) {
    const field = nextExtraction.fields.find((item) => item.key === key);
    if (!field?.value) continue;

    const normalized = normalizeExtractionDate(field.value);
    if (!normalized || normalized === String(field.value).trim()) continue;

    nextExtraction = updateExtractionField(nextExtraction, key, () =>
      applyScalarFieldValue(field, normalized)
    );
  }

  return nextExtraction;
}

export function getExtractionScalarValue(
  extraction: ShiftFormExtractionDTO,
  key: string
): unknown {
  const field = extraction.fields.find((item) => item.key === key);
  if (!field) return null;
  const isManual = field.source === 'manual';
  if (field.state !== 'observed' && !isManual) return null;
  return field.value;
}

export function parseShiftFormTimeOnDate(
  dateStr: string,
  timeRaw: unknown,
  timezone: string
): Date | null {
  if (!dateStr || timeRaw == null) return null;
  const timeStr = String(timeRaw).trim();
  if (!timeStr) return null;

  const formats = [
    'YYYY-MM-DD HH:mm',
    'YYYY-MM-DD H:mm',
    'YYYY-MM-DD h:mm A',
    'YYYY-MM-DD h:mm a',
    'YYYY-MM-DD HH:mm:ss'
  ];

  for (const format of formats) {
    const parsed = moment.tz(`${dateStr} ${timeStr}`, format, true, timezone);
    if (parsed.isValid()) return parsed.toDate();
  }

  const fallback = moment.tz(`${dateStr} ${timeStr}`, timezone);
  return fallback.isValid() ? fallback.toDate() : null;
}

export function resolveShiftBoundsFromExtraction(
  extraction: ShiftFormExtractionDTO,
  timezone: string
): { dateStr: string; startedAt: Date; endedAt: Date } | null {
  const dateStr = normalizeExtractionDate(
    getExtractionScalarValue(extraction, 'date')
  );
  if (!dateStr) return null;

  const startedAt = parseShiftFormTimeOnDate(
    dateStr,
    getExtractionScalarValue(extraction, 'start_time'),
    timezone
  );
  const endedAt = parseShiftFormTimeOnDate(
    dateStr,
    getExtractionScalarValue(extraction, 'end_time'),
    timezone
  );
  if (!startedAt || !endedAt) return null;

  return { dateStr, startedAt, endedAt };
}

export function validateIntervalEntries(
  entries: ShiftFormIntervalEntry[]
): string | null {
  if (entries.length === 0) return null;

  for (let index = 0; index < entries.length; index += 1) {
    const entry = entries[index];
    if (!entry.startTime.trim() || !entry.endTime.trim()) {
      return 'Each entry must include a start time and end time.';
    }
    const startMinutes = parseTimeToMinutes(entry.startTime);
    const endMinutes = parseTimeToMinutes(entry.endTime);
    if (startMinutes == null || endMinutes == null) {
      return 'Enter valid times in HH:MM format.';
    }
    if (endMinutes <= startMinutes) {
      return 'End time must be after start time for each entry.';
    }
  }

  return null;
}

export function validateIntervalEntriesWithinShiftBounds(
  entries: ShiftFormIntervalEntry[],
  dateStr: string,
  shiftStartTime: string,
  shiftEndTime: string,
  timezone: string,
  outsideShiftMessage: string
): string | null {
  if (entries.length === 0) return null;
  if (!dateStr.trim() || !shiftStartTime.trim() || !shiftEndTime.trim()) {
    return null;
  }

  const startedAt = parseShiftFormTimeOnDate(dateStr, shiftStartTime, timezone);
  const endedAt = parseShiftFormTimeOnDate(dateStr, shiftEndTime, timezone);
  if (!startedAt || !endedAt) return null;

  for (const entry of entries) {
    const pauseStart = parseShiftFormTimeOnDate(
      dateStr,
      entry.startTime,
      timezone
    );
    const pauseEnd = parseShiftFormTimeOnDate(dateStr, entry.endTime, timezone);
    if (!pauseStart || !pauseEnd) continue;
    if (pauseStart < startedAt || pauseEnd > endedAt) {
      return outsideShiftMessage;
    }
  }

  return null;
}

function resolveIntervalEntriesForValidation(
  field: ExtractedShiftFormFieldDTO
): ShiftFormIntervalEntry[] {
  const entries = getIntervalEntries(field);
  if (entries.length > 0) return entries;
  return parseIntervalEntriesFromValueText(field.value);
}

export function validateIntervalsWithinShift(
  extraction: ShiftFormExtractionDTO,
  timezone: string,
  messages: {
    outsideShift: string;
    timeRangeFormat: string;
  }
): Record<string, string> {
  const bounds = resolveShiftBoundsFromExtraction(extraction, timezone);
  if (!bounds) return {};

  const errors: Record<string, string> = {};
  const fieldByKey = new Map(
    extraction.fields.map((field) => [field.key, field])
  );
  const shiftStartTime = String(
    getExtractionScalarValue(extraction, 'start_time') ?? ''
  );
  const shiftEndTime = String(
    getExtractionScalarValue(extraction, 'end_time') ?? ''
  );

  for (const key of INTERVAL_FIELD_KEYS) {
    const field = fieldByKey.get(key);
    if (!field) continue;

    const formatError = validateIntervalFieldFormat(
      field,
      messages.timeRangeFormat
    );
    if (formatError) {
      errors[key] = formatError;
      continue;
    }

    const entries = resolveIntervalEntriesForValidation(field);
    if (entries.length === 0) continue;

    const basicError = validateIntervalEntries(entries);
    if (basicError) {
      errors[key] = basicError;
      continue;
    }

    const withinShiftError = validateIntervalEntriesWithinShiftBounds(
      entries,
      bounds.dateStr,
      shiftStartTime,
      shiftEndTime,
      timezone,
      messages.outsideShift
    );
    if (withinShiftError) {
      errors[key] = withinShiftError;
    }
  }

  return errors;
}

function getMinutesOnServiceDate(
  dateStr: string,
  timeRaw: unknown,
  timezone: string
): number | null {
  const instant = parseShiftFormTimeOnDate(dateStr, timeRaw, timezone);
  if (!instant) return null;
  const localized = moment.tz(instant, timezone);
  return localized.hours() * 60 + localized.minutes();
}

function getExistingShiftWallClockMinutes(
  shift: ExistingShiftForValidation,
  timezone: string
): { serviceDate: string; startMin: number; endMin: number } | null {
  if (!shift.startedAt || !shift.endedAt) return null;

  const serviceDate =
    shift.dateOfService?.slice(0, 10) ??
    moment.tz(shift.startedAt, timezone).format('YYYY-MM-DD');
  const existingStart = moment.tz(shift.startedAt, timezone);
  const existingEnd = moment.tz(shift.endedAt, timezone);

  return {
    serviceDate,
    startMin: existingStart.hours() * 60 + existingStart.minutes(),
    endMin: existingEnd.hours() * 60 + existingEnd.minutes()
  };
}

export function validateShiftTimeOrder(
  extraction: ShiftFormExtractionDTO,
  timezone: string,
  message: string
): Record<string, string> {
  const dateStr = normalizeExtractionDate(
    getExtractionScalarValue(extraction, 'date')
  );
  if (!dateStr) return {};

  const startMin = getMinutesOnServiceDate(
    dateStr,
    getExtractionScalarValue(extraction, 'start_time'),
    timezone
  );
  const endMin = getMinutesOnServiceDate(
    dateStr,
    getExtractionScalarValue(extraction, 'end_time'),
    timezone
  );
  if (startMin == null || endMin == null) return {};

  if (endMin <= startMin) {
    return { end_time: message };
  }

  return {};
}

function wallClockRangesOverlap(
  startA: number,
  endA: number,
  startB: number,
  endB: number
): boolean {
  return startA < endB && endA > startB;
}

export function findDuplicateShiftError(
  extraction: ShiftFormExtractionDTO,
  existingShifts: ExistingShiftForValidation[],
  timezone: string
): boolean {
  const dateStr = normalizeExtractionDate(
    getExtractionScalarValue(extraction, 'date')
  );
  if (!dateStr) return false;

  const startMin = getMinutesOnServiceDate(
    dateStr,
    getExtractionScalarValue(extraction, 'start_time'),
    timezone
  );
  const endMin = getMinutesOnServiceDate(
    dateStr,
    getExtractionScalarValue(extraction, 'end_time'),
    timezone
  );
  if (startMin == null || endMin == null) return false;

  for (const shift of existingShifts) {
    if (shift.status === SHIFT_STATUS.CANCELLED) continue;
    const existing = getExistingShiftWallClockMinutes(shift, timezone);
    if (!existing || existing.serviceDate !== dateStr) continue;
    if (existing.startMin === startMin && existing.endMin === endMin) {
      return true;
    }
  }

  return false;
}

export function findShiftOverlapError(
  extraction: ShiftFormExtractionDTO,
  existingShifts: ExistingShiftForValidation[],
  timezone: string
): boolean {
  const dateStr = normalizeExtractionDate(
    getExtractionScalarValue(extraction, 'date')
  );
  if (!dateStr) return false;

  const newStartMin = getMinutesOnServiceDate(
    dateStr,
    getExtractionScalarValue(extraction, 'start_time'),
    timezone
  );
  const newEndMin = getMinutesOnServiceDate(
    dateStr,
    getExtractionScalarValue(extraction, 'end_time'),
    timezone
  );
  if (newStartMin == null || newEndMin == null || newEndMin <= newStartMin) {
    return false;
  }

  for (const shift of existingShifts) {
    if (shift.status === SHIFT_STATUS.CANCELLED) continue;
    const existing = getExistingShiftWallClockMinutes(shift, timezone);
    if (!existing || existing.serviceDate !== dateStr) continue;

    if (
      wallClockRangesOverlap(
        newStartMin,
        newEndMin,
        existing.startMin,
        existing.endMin
      )
    ) {
      return true;
    }
  }

  return false;
}

export function summarizeIntervalEntries(
  entries: ShiftFormIntervalEntry[]
): string {
  const valid = entries.filter(
    (entry) => entry.startTime.trim() && entry.endTime.trim()
  );
  if (valid.length === 0) return '';

  const totalMinutes = valid.reduce((sum, entry) => {
    const start = parseTimeToMinutes(entry.startTime);
    const end = parseTimeToMinutes(entry.endTime);
    if (start == null || end == null || end <= start) return sum;
    return sum + (end - start);
  }, 0);

  if (totalMinutes <= 0) {
    return valid
      .map((entry) => `${entry.startTime} – ${entry.endTime}`)
      .join('; ');
  }

  if (totalMinutes % 60 === 0) {
    const hours = totalMinutes / 60;
    return `${hours} hour${hours === 1 ? '' : 's'}`;
  }
  return `${totalMinutes} minutes`;
}

export function isExtractedFieldComplete(
  field: ExtractedShiftFormFieldDTO | undefined
): boolean {
  if (!field) return false;

  if (INTERVAL_FIELD_KEYS.has(field.key)) {
    const entries = getIntervalEntries(field);
    if (entries.length > 0) {
      return validateIntervalEntries(entries) === null;
    }
    const value = String(field.value ?? '').trim();
    if (!value) return true;
    return (
      parseIntervalEntriesFromValueText(value).length > 0 ||
      !isDurationOnlyIntervalValue(value)
    );
  }

  if (field.key === 'attestation' || field.key === 'signature_present') {
    return field.state === 'observed' && coerceBoolean(field.value);
  }

  if (field.state !== 'observed') {
    return false;
  }

  if (typeof field.value === 'boolean') {
    return field.value;
  }

  if (typeof field.value === 'number') {
    return !Number.isNaN(field.value);
  }

  return Boolean(String(field.value ?? '').trim());
}

export function validateShiftFormExtraction(
  extraction: ShiftFormExtractionDTO,
  messages: {
    required: (label: string) => string;
    intervalOutsideShift?: string;
    intervalTimeRangeFormat?: string;
    endTimeBeforeStart?: string;
    shiftDuplicate?: string;
    shiftOverlap?: string;
  },
  options?: {
    timezone?: string;
    existingShifts?: ExistingShiftForValidation[];
  }
): Record<string, string> {
  const errors: Record<string, string> = {};
  const fieldByKey = new Map(
    extraction.fields.map((field) => [field.key, field])
  );

  for (const key of REQUIRED_SHIFT_FORM_SCALAR_KEYS) {
    const field = fieldByKey.get(key);
    if (!isExtractedFieldComplete(field)) {
      errors[key] = messages.required(key);
    }
  }

  const timezone = options?.timezone?.trim() || 'UTC';

  Object.assign(
    errors,
    validateShiftTimeOrder(
      extraction,
      timezone,
      messages.endTimeBeforeStart ??
        'End time must be after start time on the same date.'
    )
  );

  const intervalErrors = validateIntervalsWithinShift(extraction, timezone, {
    outsideShift:
      messages.intervalOutsideShift ??
      'Lunch and break times must fall within the shift start and end times.',
    timeRangeFormat:
      messages.intervalTimeRangeFormat ??
      'Enter start and end times (e.g. 08:49 – 08:59). Use the edit button to add time ranges.'
  });
  Object.assign(errors, intervalErrors);

  if (!errors.end_time && options?.existingShifts) {
    if (
      messages.shiftDuplicate &&
      findDuplicateShiftError(extraction, options.existingShifts, timezone)
    ) {
      errors[SHIFT_DUPLICATE_ERROR_KEY] = messages.shiftDuplicate;
    } else if (
      messages.shiftOverlap &&
      findShiftOverlapError(extraction, options.existingShifts, timezone)
    ) {
      errors[SHIFT_OVERLAP_ERROR_KEY] = messages.shiftOverlap;
    }
  }

  return errors;
}

export function createPlaceholderField(
  key: string
): ExtractedShiftFormFieldDTO {
  return {
    key,
    value: null,
    values: null,
    state: 'blank',
    confidence: 0,
    source: 'manual'
  };
}

export function getScalarReviewFields(
  extraction: ShiftFormExtractionDTO
): ExtractedShiftFormFieldDTO[] {
  const fieldByKey = new Map(
    extraction.fields.map((field) => [field.key, field])
  );
  const extras = extraction.fields.filter(
    (field) =>
      isShiftFormScalarField(field.key) &&
      !(STANDARD_SCALAR_FIELD_ORDER as readonly string[]).includes(field.key)
  );

  const ordered = STANDARD_SCALAR_FIELD_ORDER.map(
    (key) => fieldByKey.get(key) ?? createPlaceholderField(key)
  );

  return [...ordered, ...extras];
}

export function updateExtractionField(
  extraction: ShiftFormExtractionDTO,
  key: string,
  updater: (field: ExtractedShiftFormFieldDTO) => ExtractedShiftFormFieldDTO
): ShiftFormExtractionDTO {
  let found = false;
  const fields = extraction.fields.map((field) => {
    if (field.key !== key) return field;
    found = true;
    return updater(field);
  });

  if (!found) {
    fields.push(
      updater({
        key,
        value: null,
        values: null,
        state: 'observed',
        confidence: 1,
        source: 'manual'
      })
    );
  }

  return { ...extraction, fields };
}

export function applyScalarFieldValue(
  field: ExtractedShiftFormFieldDTO,
  value: unknown
): ExtractedShiftFormFieldDTO {
  return {
    ...field,
    value,
    state: 'observed',
    confidence: 1,
    source: 'manual'
  };
}

export function applyIntervalFieldEntries(
  field: ExtractedShiftFormFieldDTO,
  entries: ShiftFormIntervalEntry[]
): ExtractedShiftFormFieldDTO {
  const validEntries = entries.filter(
    (entry) => entry.startTime.trim() && entry.endTime.trim()
  );
  if (validEntries.length === 0) {
    return {
      ...field,
      value: null,
      values: null,
      state: 'blank',
      confidence: 1,
      source: 'manual'
    };
  }

  const summary = summarizeIntervalEntries(validEntries);
  return {
    ...field,
    value: summary || null,
    values: { entries: validEntries },
    state: 'observed',
    confidence: 1,
    source: 'manual'
  };
}

export function applyChecklistFieldValue(
  field: ExtractedShiftFormFieldDTO,
  completed: boolean,
  comment: string
): ExtractedShiftFormFieldDTO {
  return {
    ...field,
    value: completed,
    values: {
      ...(field.values ?? {}),
      completed,
      comment: comment.trim()
    },
    state: 'observed',
    confidence: 1,
    source: 'manual'
  };
}
