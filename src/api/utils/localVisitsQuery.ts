import { getAllForms } from '@/db';

import { withTimeout } from './withTimeout';

/**
 * Upper bound for reading the offline visit store. A healthy read finishes in
 * well under a second; when IndexedDB hangs (blocked upgrade, stuck key
 * unwrap) the `local-visits` query must fail instead of staying pending,
 * otherwise the DSP header and dashboard show "Loading shift" forever.
 */
export const LOCAL_VISITS_READ_TIMEOUT_MS = 10_000;

export async function readLocalVisits() {
  const data = await withTimeout(
    getAllForms(),
    LOCAL_VISITS_READ_TIMEOUT_MS,
    'Reading local visits'
  );
  return { data };
}
