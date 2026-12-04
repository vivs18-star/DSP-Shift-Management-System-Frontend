import type { DspMatchResultItem } from '@api/repositories/dspMatch';

/** matchedCriteria codes the API (dsp-match.service) may return. */
export const KNOWN_MATCH_CRITERIA = [
  'acceptingNewClients',
  'emergencyShiftCoverage',
  'emergencyDistance',
  'serviceArea',
  'distance',
  'potential'
] as const;

/**
 * Client-side results filter. With `acceptingOnly`, results explicitly not
 * accepting new clients are hidden; potential DSPs (acceptingNewClients is
 * null — they have no caseload yet) stay visible.
 */
export const filterDspMatchResults = (
  items: DspMatchResultItem[],
  { acceptingOnly }: { acceptingOnly: boolean }
): DspMatchResultItem[] =>
  acceptingOnly
    ? items.filter((item) => item.acceptingNewClients !== false)
    : items;
