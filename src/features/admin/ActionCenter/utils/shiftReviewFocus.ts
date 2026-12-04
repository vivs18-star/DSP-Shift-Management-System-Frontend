import { isShiftSourceReviewAlert } from './shiftEscalationFlow';

import type { ActionItem, AlertType } from '../api/types';

export type ShiftHighlightTargetId =
  | 'shift-summary'
  | 'notepad'
  | 'checklist'
  | 'documentation'
  | 'clientPresentNote'
  | 'medicationReviewedNote'
  | 'safetyCheckNote'
  | 'followUpNote';

export type KeywordMatchContext = {
  keyword: string;
  source: string;
  excerpt: string;
};

export type ShiftReviewFocus = {
  alertType: AlertType;
  details: string | null;
  matches: KeywordMatchContext[];
};

export const SHIFT_ALERT_HIGHLIGHT_CLASS =
  'ring-2 ring-amber-500 ring-offset-2 rounded-xl bg-amber-50/90 dark:bg-amber-950/40 transition-shadow duration-300';

export function buildShiftReviewFocusFromActionItem(
  item: ActionItem
): ShiftReviewFocus | null {
  if (!isShiftSourceReviewAlert(item)) return null;

  const ctx = item.context as Record<string, unknown> | null;
  const rawMatches = ctx?.matches;
  const matches: KeywordMatchContext[] = Array.isArray(rawMatches)
    ? rawMatches
        .map((m) => {
          if (!m || typeof m !== 'object') return null;
          const row = m as Record<string, unknown>;
          if (typeof row.source !== 'string') return null;
          return {
            keyword: String(row.keyword ?? ''),
            source: row.source,
            excerpt: String(row.excerpt ?? '')
          };
        })
        .filter((m): m is KeywordMatchContext => m !== null)
    : [];

  return {
    alertType: item.alertType as AlertType,
    details: item.details?.trim() || null,
    matches
  };
}

export function mapKeywordSourceToTarget(
  source: string
): ShiftHighlightTargetId {
  switch (source) {
    case 'Shift Notes':
      return 'shift-summary';
    case 'Client Present Note':
      return 'clientPresentNote';
    case 'Medication Reviewed Note':
      return 'medicationReviewedNote';
    case 'Safety Check Note':
      return 'safetyCheckNote';
    case 'Follow-Up Note':
      return 'followUpNote';
    case 'Incident Details':
      return 'shift-summary';
    default:
      if (source.startsWith('Checklist:')) return 'documentation';
      return 'shift-summary';
  }
}

export type VisitTextForHighlight = {
  notes?: string | null;
  clientPresentNote?: string | null;
  medicationReviewedNote?: string | null;
  safetyCheckNote?: string | null;
  followUpNote?: string | null;
  notepadText?: string | null;
};

const TARGET_FIELD_GETTERS: Record<
  ShiftHighlightTargetId,
  (v: VisitTextForHighlight) => string | null | undefined
> = {
  'shift-summary': (v) => v.notes,
  notepad: (v) => v.notepadText,
  checklist: () => null,
  documentation: () => null,
  clientPresentNote: (v) => v.clientPresentNote,
  medicationReviewedNote: (v) => v.medicationReviewedNote,
  safetyCheckNote: (v) => v.safetyCheckNote,
  followUpNote: (v) => v.followUpNote
};

function extractSearchNeedles(details: string | null): string[] {
  if (!details?.trim()) return [];

  const needles: string[] = [];
  const trimmed = details.trim();

  if (trimmed.length >= 12) {
    needles.push(trimmed.slice(0, 80).trim());
  }

  const quoted = trimmed.match(/"([^"]{8,})"/);
  if (quoted?.[1]) needles.push(quoted[1]);

  const words = trimmed
    .replace(/[^\w\s']/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length >= 5);
  needles.push(...words.slice(0, 5));

  return Array.from(
    new Set(needles.map((n) => n.trim()).filter((n) => n.length >= 8))
  );
}

function findTargetsByTextSearch(
  details: string | null,
  visit: VisitTextForHighlight
): ShiftHighlightTargetId[] {
  const needles = extractSearchNeedles(details);
  if (needles.length === 0) return [];

  const searchableTargets: ShiftHighlightTargetId[] = [
    'shift-summary',
    'notepad',
    'clientPresentNote',
    'medicationReviewedNote',
    'safetyCheckNote',
    'followUpNote'
  ];

  for (const needle of needles) {
    const lowerNeedle = needle.toLowerCase();
    for (const targetId of searchableTargets) {
      const text = TARGET_FIELD_GETTERS[targetId](visit);
      if (text && text.toLowerCase().includes(lowerNeedle)) {
        return [targetId];
      }
    }
  }

  return [];
}

const AI_DOCUMENTATION_TARGETS: ShiftHighlightTargetId[] = [
  'shift-summary',
  'notepad',
  'documentation',
  'checklist'
];

/** Resolve which existing shift fields to scroll to and highlight. */
export function resolveShiftHighlightTargets(
  focus: ShiftReviewFocus,
  visit: VisitTextForHighlight
): ShiftHighlightTargetId[] {
  if (focus.alertType === 'INCIDENT_KEYWORD_DETECTED' && focus.matches.length) {
    return Array.from(
      new Set(focus.matches.map((m) => mapKeywordSourceToTarget(m.source)))
    );
  }

  if (focus.alertType === 'AI_INCIDENT_DETECTED') {
    const fromText = findTargetsByTextSearch(focus.details, visit);
    if (fromText.length) return fromText;
    return AI_DOCUMENTATION_TARGETS;
  }

  return findTargetsByTextSearch(focus.details, visit);
}

export function applyShiftHighlightTargets(
  root: ParentNode,
  targetIds: ShiftHighlightTargetId[]
): () => void {
  const elements: HTMLElement[] = [];
  for (const id of targetIds) {
    const el = root.querySelector<HTMLElement>(`[data-shift-highlight="${id}"]`);
    if (el) elements.push(el);
  }

  if (elements.length === 0) return () => undefined;

  elements[0].scrollIntoView({ behavior: 'smooth', block: 'center' });
  for (const el of elements) {
    el.classList.add(...SHIFT_ALERT_HIGHLIGHT_CLASS.split(/\s+/));
  }

  return () => {
    for (const el of elements) {
      el.classList.remove(...SHIFT_ALERT_HIGHLIGHT_CLASS.split(/\s+/));
    }
  };
}
