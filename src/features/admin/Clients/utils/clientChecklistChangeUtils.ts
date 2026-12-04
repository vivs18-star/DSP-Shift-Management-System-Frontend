import { applyLegacyCarePlanTiming } from '@helper/carePlanTiming';
import { isAxiosError } from 'axios';

/**
 * Client Edit → checklist "Why was this change made?".
 *
 * Mirrors the API diff (UnityDspAPI `client-checklist-change.util.ts`) so the
 * Save popup can list the changes before the request is sent. The API is the
 * source of truth: when it still finds changes we did not, it answers 400 with
 * `CHECKLIST_CHANGE_REASON_REQUIRED` and its own change list
 * (see {@link getChecklistChangeReasonRequiredChanges}).
 */

export const CHECKLIST_CHANGE_REASON_MAX_LENGTH = 1000;
export const CHECKLIST_CHANGE_REASON_REQUIRED_CODE =
  'CHECKLIST_CHANGE_REASON_REQUIRED';

export const CHECKLIST_TRACKED_FIELDS = [
  'label',
  'actionable',
  'frequencyKind',
  'intervalHours',
  'timesPerDay',
  'intervalDays',
  'dayOfWeek',
  'category',
  'categoryColor',
  'commentRequired',
  'timeRequired',
  'commentHelpText',
  'timeHelpText',
  'documentLink'
] as const;

export type ChecklistTrackedField = (typeof CHECKLIST_TRACKED_FIELDS)[number];
export type ChecklistChangeType = 'added' | 'removed' | 'modified';
export type ChecklistChangeSource =
  | 'ai_suggestion'
  | 'previous_value'
  | 'manual';

export type ChecklistFieldChange = {
  field: ChecklistTrackedField;
  before: unknown;
  after: unknown;
};

export type ChecklistItemChange = {
  type: ChecklistChangeType;
  itemId: string;
  label: string;
  source: ChecklistChangeSource;
  /** For AI items, `before` is the AI suggestion as generated. */
  fields: ChecklistFieldChange[];
};

/** The AI suggestion as generated, sent as the `aiOriginal` audit hint. */
export type ChecklistAiOriginal = Partial<
  Record<ChecklistTrackedField, unknown>
>;

type ChecklistItemLike = Record<string, unknown>;
type Snapshot = Record<ChecklistTrackedField, unknown>;

const TRACKED_FIELD_SET = new Set<string>(CHECKLIST_TRACKED_FIELDS);

function toItem(raw: unknown): ChecklistItemLike {
  if (typeof raw === 'string') return { label: raw };
  if (raw && typeof raw === 'object') return raw as ChecklistItemLike;
  return { label: raw == null ? '' : String(raw) };
}

function emptyToNull(value: unknown): unknown {
  if (typeof value === 'string') {
    const trimmed = value.trim();
    return trimmed ? trimmed : null;
  }
  return value ?? null;
}

function snapshot(rawItem: ChecklistItemLike): Snapshot {
  // Stored rows may only carry legacy free-text timing; compare them in the
  // structured shape they are read (and saved) in, like the API does.
  const item = applyLegacyCarePlanTiming(rawItem);
  const frequencyKind = item.frequencyKind ?? 'ONCE_PER_SHIFT';
  return {
    label: String(item.label ?? '').trim(),
    actionable: item.actionable ?? false,
    frequencyKind,
    intervalHours:
      frequencyKind === 'EVERY_N_HOURS' ? (item.intervalHours ?? null) : null,
    timesPerDay:
      frequencyKind === 'N_TIMES_PER_DAY' ? (item.timesPerDay ?? null) : null,
    intervalDays:
      frequencyKind === 'EVERY_X_DAYS' ? (item.intervalDays ?? null) : null,
    dayOfWeek: frequencyKind === 'WEEKLY' ? (item.dayOfWeek ?? null) : null,
    category: item.category ?? 'CHECKLIST',
    categoryColor: emptyToNull(item.categoryColor),
    commentRequired: item.commentRequired ?? item.noteRequired ?? false,
    timeRequired: item.timeRequired ?? false,
    commentHelpText: emptyToNull(item.commentHelpText),
    timeHelpText: emptyToNull(item.timeHelpText),
    documentLink: item.documentLink ?? null
  };
}

/** JSON with sorted keys, so key order never counts as a change. */
export function stableStringify(value: unknown): string {
  if (value === undefined) return 'null';
  if (value === null || typeof value !== 'object') {
    return JSON.stringify(value);
  }
  if (Array.isArray(value)) {
    return `[${value.map((entry) => stableStringify(entry)).join(',')}]`;
  }
  const record = value as Record<string, unknown>;
  const keys = Object.keys(record)
    .filter((key) => record[key] !== undefined)
    .sort();
  return `{${keys
    .map((key) => `${JSON.stringify(key)}:${stableStringify(record[key])}`)
    .join(',')}}`;
}

function diffSnapshots(
  before: Snapshot,
  after: Snapshot,
  fields: readonly ChecklistTrackedField[] = CHECKLIST_TRACKED_FIELDS
): ChecklistFieldChange[] {
  const changes: ChecklistFieldChange[] = [];
  for (const field of fields) {
    if (stableStringify(before[field]) !== stableStringify(after[field])) {
      changes.push({ field, before: before[field], after: after[field] });
    }
  }
  return changes;
}

/**
 * Diffs the stored checklist against the one about to be saved. Items match
 * by `id`. `aiOriginalById` holds the suggestion as generated for items that
 * came from Generate Checklist and were not saved yet.
 */
export function buildClientChecklistChanges(
  beforeRaw: unknown,
  afterRaw: unknown,
  aiOriginalById: ReadonlyMap<string, ChecklistAiOriginal> = new Map()
): ChecklistItemChange[] {
  const before = (Array.isArray(beforeRaw) ? beforeRaw : []).map(toItem);
  const after = (Array.isArray(afterRaw) ? afterRaw : []).map(toItem);
  const keyOf = (item: ChecklistItemLike, index: number, side: string) =>
    item.id ? String(item.id) : `${side}-${index}`;

  const beforeById = new Map(
    before.map((item, index) => [keyOf(item, index, 'before'), item])
  );
  const afterIds = new Set(
    after.map((item, index) => keyOf(item, index, 'after'))
  );

  const changes: ChecklistItemChange[] = [];

  after.forEach((item, index) => {
    const itemId = keyOf(item, index, 'after');
    const next = snapshot(item);
    const label = String(next.label);
    const prior = beforeById.get(itemId);
    const aiOriginal =
      aiOriginalById.get(itemId) ??
      (item.aiOriginal && typeof item.aiOriginal === 'object'
        ? (item.aiOriginal as ChecklistAiOriginal)
        : undefined);
    const isAi = item.changeSource === 'ai_suggestion' || Boolean(aiOriginal);

    if (!prior) {
      let fields: ChecklistFieldChange[] = [];
      if (aiOriginal) {
        const compared = CHECKLIST_TRACKED_FIELDS.filter(
          (field) => aiOriginal[field] !== undefined
        );
        fields = diffSnapshots(snapshot(aiOriginal), next, compared);
      }
      changes.push({
        type: 'added',
        itemId,
        label,
        source: isAi ? 'ai_suggestion' : 'manual',
        fields
      });
      return;
    }

    const fields = diffSnapshots(snapshot(prior), next);
    if (!fields.length) return;
    changes.push({
      type: 'modified',
      itemId,
      label,
      source:
        item.changeSource === 'ai_suggestion'
          ? 'ai_suggestion'
          : 'previous_value',
      fields
    });
  });

  before.forEach((item, index) => {
    const itemId = keyOf(item, index, 'before');
    if (afterIds.has(itemId)) return;
    changes.push({
      type: 'removed',
      itemId,
      label: String(snapshot(item).label),
      source: 'previous_value',
      fields: []
    });
  });

  return changes;
}

/**
 * Adds the `changeSource` / `aiOriginal` audit hints to checklist items that
 * were applied from Generate Checklist and are not saved yet.
 */
export function withChecklistAiHints<T extends { id?: string }>(
  items: T[] | undefined,
  aiOriginalById: ReadonlyMap<string, ChecklistAiOriginal>,
  storedRaw: unknown
): Array<
  T & { changeSource?: 'ai_suggestion'; aiOriginal?: ChecklistAiOriginal }
> {
  const storedIds = new Set(
    (Array.isArray(storedRaw) ? storedRaw : [])
      .map((raw) => toItem(raw).id)
      .filter(Boolean)
      .map(String)
  );
  return (items ?? []).map((item) => {
    const id = item.id ? String(item.id) : '';
    const aiOriginal = id ? aiOriginalById.get(id) : undefined;
    if (!aiOriginal || storedIds.has(id)) return item;
    return { ...item, changeSource: 'ai_suggestion' as const, aiOriginal };
  });
}

/** Checks the Reason text; returns an error kind or `null` when valid. */
export function validateChecklistChangeReason(
  reason: string
): 'required' | 'tooLong' | null {
  const trimmed = reason.trim();
  if (!trimmed) return 'required';
  if (trimmed.length > CHECKLIST_CHANGE_REASON_MAX_LENGTH) return 'tooLong';
  return null;
}

function parseServerChange(raw: unknown): ChecklistItemChange | null {
  if (!raw || typeof raw !== 'object') return null;
  const change = raw as Record<string, unknown>;
  const type = change.type;
  if (type !== 'added' && type !== 'removed' && type !== 'modified') {
    return null;
  }
  const source = change.source;
  const fields = Array.isArray(change.fields)
    ? (change.fields as unknown[]).flatMap((entry) => {
        if (!entry || typeof entry !== 'object') return [];
        const field = (entry as Record<string, unknown>).field;
        if (typeof field !== 'string' || !TRACKED_FIELD_SET.has(field)) {
          return [];
        }
        return [
          {
            field: field as ChecklistTrackedField,
            before: (entry as Record<string, unknown>).before ?? null,
            after: (entry as Record<string, unknown>).after ?? null
          }
        ];
      })
    : [];
  return {
    type,
    itemId: String(change.itemId ?? ''),
    label: String(change.label ?? ''),
    source:
      source === 'ai_suggestion' || source === 'manual'
        ? source
        : 'previous_value',
    fields
  };
}

/**
 * When the API rejected a save because the checklist changed without a
 * reason, returns its change list (possibly empty); otherwise `null`.
 */
export function getChecklistChangeReasonRequiredChanges(
  error: unknown
): ChecklistItemChange[] | null {
  if (!isAxiosError(error)) return null;
  const data = error.response?.data as
    | { code?: unknown; changes?: unknown }
    | undefined;
  if (data?.code !== CHECKLIST_CHANGE_REASON_REQUIRED_CODE) return null;
  return (Array.isArray(data.changes) ? data.changes : [])
    .map(parseServerChange)
    .filter((change): change is ChecklistItemChange => change !== null);
}
