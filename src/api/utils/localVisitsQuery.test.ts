import { afterEach, describe, expect, it, vi } from 'vitest';

const getAllForms = vi.fn();

vi.mock('@/db', () => ({
  getAllForms: () => getAllForms()
}));

import {
  LOCAL_VISITS_READ_TIMEOUT_MS,
  readLocalVisits
} from './localVisitsQuery';
import { TimeoutError } from './withTimeout';

afterEach(() => {
  vi.useRealTimers();
  getAllForms.mockReset();
});

describe('readLocalVisits', () => {
  it('wraps the offline visits in the query envelope', async () => {
    getAllForms.mockResolvedValue([{ id: 'v1' }]);
    await expect(readLocalVisits()).resolves.toEqual({
      data: [{ id: 'v1' }]
    });
  });

  it('fails instead of staying pending when IndexedDB hangs (#968)', async () => {
    vi.useFakeTimers();
    getAllForms.mockReturnValue(new Promise(() => {}));
    const pending = readLocalVisits();
    const assertion = expect(pending).rejects.toBeInstanceOf(TimeoutError);
    await vi.advanceTimersByTimeAsync(LOCAL_VISITS_READ_TIMEOUT_MS);
    await assertion;
  });
});
