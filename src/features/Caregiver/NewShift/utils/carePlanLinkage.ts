/**
 * "If checked, show" linkage between attendant care supports items
 * (CARE_PLAN_OPTION system configs).
 *
 * A trigger item lists the ids of the items it reveals in
 * `metadata.showWhenCheckedItemIds`. Mirrors the API's
 * `hiddenLinkedItemLabels` (UnityDspAPI care-plan-option-linkage.util.ts):
 * shift checklist items are matched to catalog options by label, a linked
 * item stays hidden while every trigger of it that is on the shift is
 * unchecked, and a linked item whose triggers are not on the shift is shown
 * as usual. Hidden items never block submission; their saved answers are kept.
 */

export const SHOW_WHEN_CHECKED_METADATA_KEY = 'showWhenCheckedItemIds';

export type CarePlanLinkOption = {
  id: string;
  label: string;
  metadata?: { showWhenCheckedItemIds?: unknown } | null;
};

type LinkableItem = { label: string; status?: string | null };

/** Linked ids stored on an option (tolerates legacy / malformed metadata). */
export function showWhenCheckedIdsOf(
  option: Pick<CarePlanLinkOption, 'metadata'> | null | undefined
): string[] {
  const raw = option?.metadata?.showWhenCheckedItemIds;
  if (!Array.isArray(raw)) return [];
  return raw.filter(
    (value): value is string => typeof value === 'string' && !!value.trim()
  );
}

const labelKey = (label: string | null | undefined): string =>
  String(label ?? '')
    .trim()
    .toLowerCase();

/** A trigger counts as checked when its status is not PENDING or SKIPPED. */
export function isCarePlanItemChecked(item: LinkableItem): boolean {
  const status = String(item.status ?? '')
    .trim()
    .toUpperCase();
  return status !== '' && status !== 'PENDING' && status !== 'SKIPPED';
}

/** Lowercased labels of shift items currently hidden by the linkage. */
export function hiddenLinkedItemLabels(
  items: LinkableItem[],
  options: CarePlanLinkOption[] | null | undefined
): Set<string> {
  const hidden = new Set<string>();
  if (!items.length || !options?.length) return hidden;

  const checkedByLabel = new Map<string, boolean>();
  for (const item of items) {
    const key = labelKey(item.label);
    if (!key) continue;
    checkedByLabel.set(
      key,
      (checkedByLabel.get(key) ?? false) || isCarePlanItemChecked(item)
    );
  }

  const optionLabelById = new Map(
    options.map((option) => [option.id, labelKey(option.label)])
  );

  const revealState = new Map<string, boolean>();
  for (const trigger of options) {
    const triggerKey = labelKey(trigger.label);
    if (!checkedByLabel.has(triggerKey)) continue;
    const triggerChecked = checkedByLabel.get(triggerKey) === true;
    for (const targetId of showWhenCheckedIdsOf(trigger)) {
      const targetKey = optionLabelById.get(targetId);
      if (!targetKey || targetKey === triggerKey) continue;
      revealState.set(
        targetKey,
        (revealState.get(targetKey) ?? false) || triggerChecked
      );
    }
  }

  for (const [targetKey, revealed] of revealState) {
    if (!revealed && checkedByLabel.has(targetKey)) hidden.add(targetKey);
  }
  return hidden;
}

/**
 * Items that should be shown (and validated) right now. Items without any
 * linkage are always kept; linked items only while a trigger is checked.
 */
export function filterVisibleCarePlanItems<T extends LinkableItem>(
  items: T[],
  options: CarePlanLinkOption[] | null | undefined
): T[] {
  const hidden = hiddenLinkedItemLabels(items, options);
  if (hidden.size === 0) return items;
  return items.filter((item) => !hidden.has(labelKey(item.label)));
}

/**
 * Ids of every option that can reach `selfId` through links (including
 * itself). Linking `selfId` to any of them would form a loop, which the API
 * rejects, so the admin picker leaves them out.
 */
export function linkAncestorIds(
  selfId: string,
  options: Array<Pick<CarePlanLinkOption, 'id' | 'metadata'>>
): Set<string> {
  const incoming = new Map<string, string[]>();
  for (const option of options) {
    for (const target of showWhenCheckedIdsOf(option)) {
      const bucket = incoming.get(target) ?? [];
      bucket.push(option.id);
      incoming.set(target, bucket);
    }
  }
  const result = new Set<string>([selfId]);
  const stack = [selfId];
  while (stack.length > 0) {
    const current = stack.pop()!;
    for (const source of incoming.get(current) ?? []) {
      if (result.has(source)) continue;
      result.add(source);
      stack.push(source);
    }
  }
  return result;
}
