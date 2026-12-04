export const DSP_VIEW_BLOCK_IDS = [
  'notepad',
  'carePlan',
  'aiSummary',
  'shiftNotes',
  'medicalProfessionalVisits',
  'reviewPlans',
  'reportIncident',
  'photo'
] as const;

export type DspViewBlockId = (typeof DSP_VIEW_BLOCK_IDS)[number];

export const DSP_VIEW_BLOCK_DEFAULT_ORDER: DspViewBlockId[] = [
  ...DSP_VIEW_BLOCK_IDS
];

export const DSP_VIEW_BLOCK_FLEX_ORDER_START = 10;

/**
 * Merge a saved permutation with the current default catalog.
 * Unknown/duplicate ids are dropped. Newly added default ids (e.g. after a
 * feature merge) are inserted next to their default neighbors — not appended
 * at the end — so Medical Professional Visits stays after Shift Notes when
 * orgs still have a pre-feature saved order.
 */
export function resolveDspViewBlockOrder(
  saved: string[] | null | undefined
): DspViewBlockId[] {
  const known = new Set<string>(DSP_VIEW_BLOCK_DEFAULT_ORDER);
  const seen = new Set<string>();
  const result: DspViewBlockId[] = [];
  for (const id of saved ?? []) {
    if (!known.has(id) || seen.has(id)) continue;
    seen.add(id);
    result.push(id as DspViewBlockId);
  }

  for (const id of DSP_VIEW_BLOCK_DEFAULT_ORDER) {
    if (seen.has(id)) continue;

    const defaultIndex = DSP_VIEW_BLOCK_DEFAULT_ORDER.indexOf(id);
    let insertAt = result.length;
    let foundNeighbor = false;

    for (let i = defaultIndex - 1; i >= 0; i--) {
      const predecessor = DSP_VIEW_BLOCK_DEFAULT_ORDER[i];
      const predecessorPos = result.indexOf(predecessor);
      if (predecessorPos !== -1) {
        insertAt = predecessorPos + 1;
        foundNeighbor = true;
        break;
      }
    }

    if (!foundNeighbor) {
      for (
        let i = defaultIndex + 1;
        i < DSP_VIEW_BLOCK_DEFAULT_ORDER.length;
        i++
      ) {
        const successor = DSP_VIEW_BLOCK_DEFAULT_ORDER[i];
        const successorPos = result.indexOf(successor);
        if (successorPos !== -1) {
          insertAt = successorPos;
          break;
        }
      }
    }

    result.splice(insertAt, 0, id);
    seen.add(id);
  }

  return result;
}

export function buildDspViewFlexOrder(
  resolved: DspViewBlockId[]
): Record<DspViewBlockId, number> {
  return DSP_VIEW_BLOCK_DEFAULT_ORDER.reduce(
    (map, id) => {
      const index = resolved.indexOf(id);
      map[id] = DSP_VIEW_BLOCK_FLEX_ORDER_START + (index === -1 ? 0 : index);
      return map;
    },
    {} as Record<DspViewBlockId, number>
  );
}
