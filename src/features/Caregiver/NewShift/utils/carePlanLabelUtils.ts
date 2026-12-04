import type { CarePlanDocumentLink } from '@api/types/carePlanDocumentLink.dto';
import type { CarePlanFrequencyKind } from '@api/types/shiftCarePlan.dto';
import type { CarePlanLabelForSnapshot } from '@features/Caregiver/NewShift/snapshotBuilder';

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const isUuid = (value: unknown): value is string =>
  typeof value === 'string' && UUID_RE.test(value);

/** Normalize API / IndexedDB client care supports labels for snapshot building. */
export function normalizeClientCarePlanLabels(
  raw: unknown
): CarePlanLabelForSnapshot[] {
  if (!Array.isArray(raw)) return [];

  return raw.map((item: unknown) => {
    if (typeof item === 'string') {
      return {
        id: crypto.randomUUID(),
        label: item,
        actionable: false,
        frequencyKind: 'ONCE_PER_SHIFT' as CarePlanFrequencyKind
      };
    }
    if (item && typeof item === 'object' && 'label' in item) {
      const o = item as {
        id?: string;
        label: string;
        actionable?: boolean;
        frequencyKind?: CarePlanFrequencyKind;
        intervalHours?: number;
        timesPerDay?: number;
        intervalDays?: number | null;
        dayOfWeek?: number | null;
        commentRequired?: boolean;
        noteRequired?: boolean;
        timeRequired?: boolean;
        isRequired?: boolean;
        commentHelpText?: string | null;
        timeHelpText?: string | null;
        category?: string;
        categoryColor?: string | null;
        documentLink?: CarePlanDocumentLink;
      };
      return {
        id: isUuid(o.id) ? o.id : crypto.randomUUID(),
        label: o.label,
        actionable: o.actionable !== false,
        frequencyKind: o.frequencyKind ?? 'ONCE_PER_SHIFT',
        intervalHours: o.intervalHours,
        timesPerDay: o.timesPerDay,
        // Absent (not null) when unset so existing care plan hashes stay stable.
        intervalDays: o.intervalDays ?? undefined,
        dayOfWeek: o.dayOfWeek ?? undefined,
        commentRequired: o.commentRequired ?? o.noteRequired ?? false,
        timeRequired: o.timeRequired ?? false,
        isRequired: o.isRequired ?? false,
        commentHelpText: o.commentHelpText?.trim() || null,
        timeHelpText: o.timeHelpText?.trim() || null,
        category: o.category ?? 'CHECKLIST',
        categoryColor: o.categoryColor ?? null,
        documentLink: o.documentLink
      };
    }
    return {
      id: crypto.randomUUID(),
      label: String(item),
      actionable: false,
      frequencyKind: 'ONCE_PER_SHIFT' as CarePlanFrequencyKind
    };
  });
}

export function readCarePlanLabelsFromClient(
  client: Record<string, unknown> | null | undefined
): unknown {
  if (!client) return [];
  return client.carePlanLabels ?? client.carePlanItems ?? [];
}

/** Unwrap `{ data: client }` API/query payloads used on the shift page. */
export function resolveClientRecordFromQuery(
  selectedClientData: unknown,
  cachedClientRecord: Record<string, unknown> | null | undefined
): Record<string, unknown> | undefined {
  if (selectedClientData && typeof selectedClientData === 'object') {
    const wrapped = selectedClientData as { data?: unknown };
    if (wrapped.data && typeof wrapped.data === 'object') {
      return wrapped.data as Record<string, unknown>;
    }
    return selectedClientData as Record<string, unknown>;
  }
  return cachedClientRecord ?? undefined;
}

/** Map checklist label id → document link for shift UI (PDF links only). */
export function buildCarePlanDocumentLinkMap(
  labels: Array<{ id: string; documentLink?: CarePlanDocumentLink }>
): Map<string, CarePlanDocumentLink> {
  const map = new Map<string, CarePlanDocumentLink>();
  for (const label of labels) {
    const link = label.documentLink;
    if (!link?.fileId || !link.anchor) continue;
    if (link.type === 'RISK_PLAN' || link.type === 'CARE_PLAN') {
      map.set(label.id, link);
    }
  }
  return map;
}

/** Client-specific freeform checklist items — not portal-wide system config. */
export const CLIENT_OTHER_CHECKLIST_CATEGORY = 'OTHER';
export const CLIENT_OTHER_CHECKLIST_CATEGORY_COLOR = '#FFFFFF';
export const CLIENT_OTHER_CHECKLIST_CATEGORY_LABEL = 'Other';

export function isOtherChecklistCategory(
  category: string | undefined
): boolean {
  return (
    (category ?? 'CHECKLIST').toUpperCase() === CLIENT_OTHER_CHECKLIST_CATEGORY
  );
}
