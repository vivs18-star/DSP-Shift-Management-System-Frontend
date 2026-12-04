/** Normalize care-plan / checklist labels for AI gap matching. */
export function normalizeCarePlanLabel(value: string): string {
  return value
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Match an AI `missingCarePlans` label to a shift checklist item label.
 * Exact, substring, and light token overlap are accepted so form-field
 * names like "No. of medicine to take" can still hit "paracetamol"/"dolo"
 * style checklist rows when they share meaningful tokens.
 */
export function carePlanLabelMatches(
  aiLabel: string,
  itemLabel: string
): boolean {
  const a = normalizeCarePlanLabel(aiLabel);
  const b = normalizeCarePlanLabel(itemLabel);
  if (!a || !b) return false;
  if (a === b) return true;
  if (a.includes(b) || b.includes(a)) return true;

  const aTokens = a.split(' ').filter((token) => token.length > 2);
  const bTokens = b.split(' ').filter((token) => token.length > 2);
  if (aTokens.length === 0 || bTokens.length === 0) return false;

  const aSet = new Set(aTokens);
  const overlap = bTokens.filter((token) => aSet.has(token)).length;
  if (overlap >= 2) return true;
  return overlap >= 1 && Math.min(aTokens.length, bTokens.length) <= 2;
}

export function findMatchingAiMissingLabels(
  aiLabels: string[],
  itemLabel: string
): string[] {
  return aiLabels.filter((label) => carePlanLabelMatches(label, itemLabel));
}

export function hasAnyAiMissingChecklistMatch(
  aiLabels: string[],
  itemLabels: string[]
): boolean {
  return aiLabels.some((aiLabel) =>
    itemLabels.some((itemLabel) => carePlanLabelMatches(aiLabel, itemLabel))
  );
}
