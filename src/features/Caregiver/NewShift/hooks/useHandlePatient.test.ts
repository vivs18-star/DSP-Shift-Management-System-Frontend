import { describe, expect, it } from 'vitest';

import {
  mergeCachedPatient,
  normalizePatientListPayload
} from './normalizePatientListPayload';

describe('normalizePatientListPayload', () => {
  it('returns arrays as-is', () => {
    const rows = [{ id: '1', firstName: 'A' }];
    expect(normalizePatientListPayload(rows)).toEqual(rows);
  });

  it('unwraps { data: [] } and { rows: [] }', () => {
    expect(
      normalizePatientListPayload({ data: [{ id: '1', firstName: 'A' }] })
    ).toEqual([{ id: '1', firstName: 'A' }]);
    expect(
      normalizePatientListPayload({ rows: [{ id: '2', firstName: 'B' }] })
    ).toEqual([{ id: '2', firstName: 'B' }]);
  });

  it('keeps care-plan labels when the short client list is saved', () => {
    const merged = mergeCachedPatient(
      {
        id: '1',
        firstName: 'Test',
        carePlanLabels: [
          { id: 'label-1', label: 'Medication', actionable: true }
        ]
      },
      { id: '1', firstName: 'Test', lastName: 'Client', address: '1 Main St' }
    );
    expect(merged.carePlanLabels).toEqual([
      { id: 'label-1', label: 'Medication', actionable: true }
    ]);
    expect(merged.address).toBe('1 Main St');
  });

  it('returns [] for null/undefined/non-list shapes', () => {
    expect(normalizePatientListPayload(undefined)).toEqual([]);
    expect(normalizePatientListPayload(null)).toEqual([]);
    expect(normalizePatientListPayload({ total: 0 })).toEqual([]);
  });
});
