import { formatLocalDateISO } from '@helper/dateUtils';

import type { CarePlanFrequencyKind } from '@api/types/shiftCarePlan.dto';

export const SHIFT_SNAPSHOT_HISTORY_DAYS = 7;

export type CarePlanLabelForSnapshot = {
  id: string;
  label: string;
  actionable?: boolean;
  frequencyKind?: CarePlanFrequencyKind;
  intervalHours?: number;
  timesPerDay?: number;
  /** EVERY_X_DAYS: whole days between completions. */
  intervalDays?: number | null;
  /** WEEKLY: 0 = Sunday … 6 = Saturday; null/absent = any day of the week. */
  dayOfWeek?: number | null;
  commentRequired?: boolean;
  timeRequired?: boolean;
  isRequired?: boolean;
  commentHelpText?: string | null;
  timeHelpText?: string | null;
  category?: string;
  categoryColor?: string | null;
};

export type PriorCompletedItem = {
  sourceLabelKey: string;
  status: string;
  completedAt: string | null;
  comment?: string | null;
};

export type SnapshotItemDraft = {
  id: string;
  snapshotId: string;
  visitId: string;
  clientId: string;
  sourceLabelKey: string;
  label: string;
  frequencyKind: CarePlanFrequencyKind;
  intervalHours?: number;
  timesPerDay?: number;
  intervalDays?: number;
  dayOfWeek?: number;
  commentRequired: boolean;
  timeRequired?: boolean;
  isRequired?: boolean;
  commentHelpText?: string | null;
  timeHelpText?: string | null;
  category?: string;
  categoryColor?: string | null;
  status: 'PENDING' | 'COMPLETED';
  completedAt?: string | null;
  comment?: string | null;
  clientUpdatedAt: string;
};

export type SnapshotDraft = {
  id: string;
  visitId: string;
  clientId: string;
  sourceCarePlanLabelsHash: string;
  sourceCarePlanVersion: string | null;
  createdAt: string;
};

export function sameClientDay(
  completedAt: string,
  now: Date,
  timeZone?: string
): boolean {
  const fmt = (d: Date) =>
    d.toLocaleDateString('en-CA', { timeZone: timeZone || undefined });
  return fmt(new Date(completedAt)) === fmt(now);
}

export function sameIsoWeek(
  completedAt: string,
  now: Date,
  timeZone?: string
): boolean {
  const weekKey = (d: Date) => {
    const local = new Date(
      d.toLocaleString('en-US', { timeZone: timeZone || undefined })
    );
    const day = local.getDay();
    const diff = local.getDate() - day + (day === 0 ? -6 : 1);
    local.setDate(diff);
    // Local calendar parts — never toISOString().slice(0, 10), which shifts
    // Monday evening in US zones onto the next UTC day.
    return formatLocalDateISO(local);
  };
  return weekKey(new Date(completedAt)) === weekKey(now);
}

const DAY_MS = 24 * 60 * 60 * 1000;

/** Local calendar day (days since epoch) and weekday (0 = Sunday) in a zone. */
export function clientCalendarDay(
  date: Date,
  timeZone?: string
): { dayNumber: number; weekday: number } {
  let ymd: string;
  try {
    ymd = date.toLocaleDateString('en-CA', { timeZone: timeZone || undefined });
  } catch {
    ymd = date.toLocaleDateString('en-CA', { timeZone: 'UTC' });
  }
  const [y, m, d] = ymd.split('-').map((part) => Number.parseInt(part, 10));
  const utc =
    Number.isFinite(y) && Number.isFinite(m) && Number.isFinite(d)
      ? Date.UTC(y, m - 1, d)
      : Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate());
  return {
    dayNumber: Math.round(utc / DAY_MS),
    weekday: new Date(utc).getUTCDay()
  };
}

function countCompletedToday(
  labelId: string,
  priorItems: PriorCompletedItem[],
  now: Date,
  timeZone?: string
): number {
  return priorItems.filter(
    (p) =>
      p.sourceLabelKey === labelId &&
      p.status === 'COMPLETED' &&
      p.completedAt &&
      sameClientDay(p.completedAt, now, timeZone)
  ).length;
}

export function isDueAtClockIn(
  label: CarePlanLabelForSnapshot,
  priorItems: PriorCompletedItem[],
  now: Date,
  timeZone?: string
): boolean {
  const history = priorItems.filter(
    (p) => p.sourceLabelKey === label.id && p.status === 'COMPLETED'
  );
  const kind = label.frequencyKind ?? 'ONCE_PER_SHIFT';

  switch (kind) {
    case 'ONCE_PER_SHIFT':
    case 'AT_SHIFT_START':
    case 'AT_SHIFT_END':
      return true;
    case 'DAILY':
      return !history.some((h) =>
        h.completedAt ? sameClientDay(h.completedAt, now, timeZone) : false
      );
    case 'WEEKLY':
      if (label.dayOfWeek != null) {
        // Due only on the chosen weekday, unless already done that day.
        if (clientCalendarDay(now, timeZone).weekday !== label.dayOfWeek) {
          return false;
        }
        return !history.some((h) =>
          h.completedAt ? sameClientDay(h.completedAt, now, timeZone) : false
        );
      }
      return !history.some((h) =>
        h.completedAt ? sameIsoWeek(h.completedAt, now, timeZone) : false
      );
    case 'EVERY_X_DAYS': {
      const interval = Math.max(1, label.intervalDays ?? 1);
      const today = clientCalendarDay(now, timeZone).dayNumber;
      const lastDay = history.reduce<number | null>((latest, h) => {
        if (!h.completedAt) return latest;
        const day = clientCalendarDay(new Date(h.completedAt), timeZone)
          .dayNumber;
        return latest == null || day > latest ? day : latest;
      }, null);
      return lastDay == null || today - lastDay >= interval;
    }
    case 'EVERY_N_HOURS': {
      if (history.length === 0) return true;
      const latest = history.reduce((a, b) => {
        const at = a.completedAt ? new Date(a.completedAt).getTime() : 0;
        const bt = b.completedAt ? new Date(b.completedAt).getTime() : 0;
        return bt > at ? b : a;
      });
      if (!latest.completedAt) return true;
      const hours = label.intervalHours ?? 1;
      return (
        now.getTime() - new Date(latest.completedAt).getTime() >=
        hours * 3600 * 1000
      );
    }
    case 'N_TIMES_PER_DAY': {
      const n = label.timesPerDay ?? 1;
      return countCompletedToday(label.id, priorItems, now, timeZone) < n;
    }
    default:
      return true;
  }
}

export async function sha256CarePlanLabels(
  labels: CarePlanLabelForSnapshot[]
): Promise<string> {
  const text = JSON.stringify(labels);
  const buf = await crypto.subtle.digest(
    'SHA-256',
    new TextEncoder().encode(text)
  );
  return Array.from(new Uint8Array(buf))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

function latestCompletedPrior(
  labelId: string,
  priorItems: PriorCompletedItem[]
): PriorCompletedItem | null {
  const completed = priorItems.filter(
    (p) => p.sourceLabelKey === labelId && p.status === 'COMPLETED'
  );
  if (!completed.length) return null;
  return completed.reduce((a, b) => {
    const at = a.completedAt ? new Date(a.completedAt).getTime() : 0;
    const bt = b.completedAt ? new Date(b.completedAt).getTime() : 0;
    return bt > at ? b : a;
  });
}

function buildSnapshotItems(params: {
  visitId: string;
  clientId: string;
  carePlanLabels: CarePlanLabelForSnapshot[];
  priorItems: PriorCompletedItem[];
  snapshotId: string;
  now: Date;
  timeZone?: string;
}): SnapshotItemDraft[] {
  const nowIso = params.now.toISOString();
  const items: SnapshotItemDraft[] = [];

  for (const label of params.carePlanLabels.filter((l) => l.actionable)) {
    const kind = label.frequencyKind ?? 'ONCE_PER_SHIFT';
    const base = {
      snapshotId: params.snapshotId,
      visitId: params.visitId,
      clientId: params.clientId,
      sourceLabelKey: label.id,
      label: label.label,
      frequencyKind: kind,
      ...(kind === 'EVERY_N_HOURS' && label.intervalHours != null
        ? { intervalHours: label.intervalHours }
        : {}),
      ...(kind === 'N_TIMES_PER_DAY' && label.timesPerDay != null
        ? { timesPerDay: label.timesPerDay }
        : {}),
      ...(kind === 'EVERY_X_DAYS' && label.intervalDays != null
        ? { intervalDays: label.intervalDays }
        : {}),
      ...(kind === 'WEEKLY' && label.dayOfWeek != null
        ? { dayOfWeek: label.dayOfWeek }
        : {}),
      timeRequired: label.timeRequired ?? false,
      isRequired: label.isRequired ?? false,
      commentHelpText: label.commentHelpText?.trim() || null,
      timeHelpText: label.timeHelpText?.trim() || null,
      category: label.category ?? 'CHECKLIST',
      categoryColor: label.categoryColor ?? null,
      clientUpdatedAt: nowIso
    };

    if (
      !isDueAtClockIn(label, params.priorItems, params.now, params.timeZone)
    ) {
      // Shown on the checklist as already satisfied so the DSP can end the shift,
      // but never inherits the previous shift's written documentation. completedAt
      // keeps the real prior time — isDueAtClockIn's frequency math reads it, and
      // rewriting it to now would extend the window and defer a due task.
      const prior = latestCompletedPrior(label.id, params.priorItems);
      items.push({
        ...base,
        id: crypto.randomUUID(),
        commentRequired: false,
        status: 'COMPLETED',
        completedAt: prior?.completedAt ?? nowIso,
        comment: null
      });
      continue;
    }

    const n =
      kind === 'N_TIMES_PER_DAY'
        ? Math.max(
            0,
            (label.timesPerDay ?? 1) -
              countCompletedToday(
                label.id,
                params.priorItems,
                params.now,
                params.timeZone
              )
          )
        : 1;

    for (let i = 0; i < n; i++) {
      items.push({
        ...base,
        id: crypto.randomUUID(),
        commentRequired: label.commentRequired ?? false,
        status: 'PENDING'
      });
    }
  }
  return items;
}

export async function buildShiftSnapshotAsync(params: {
  visitId: string;
  clientId: string;
  carePlanLabels: CarePlanLabelForSnapshot[];
  priorItems: PriorCompletedItem[];
  sourceCarePlanVersion: string | null;
  now?: Date;
  timeZone?: string;
  snapshotId?: string;
}): Promise<{ snapshot: SnapshotDraft; items: SnapshotItemDraft[] }> {
  const now = params.now ?? new Date();
  const nowIso = now.toISOString();
  const snapshotId = params.snapshotId ?? crypto.randomUUID();
  const hash = await sha256CarePlanLabels(params.carePlanLabels);
  const items = buildSnapshotItems({
    visitId: params.visitId,
    clientId: params.clientId,
    carePlanLabels: params.carePlanLabels,
    priorItems: params.priorItems,
    snapshotId,
    now,
    timeZone: params.timeZone
  });
  return {
    snapshot: {
      id: snapshotId,
      visitId: params.visitId,
      clientId: params.clientId,
      sourceCarePlanLabelsHash: hash,
      sourceCarePlanVersion: params.sourceCarePlanVersion,
      createdAt: nowIso
    },
    items
  };
}
