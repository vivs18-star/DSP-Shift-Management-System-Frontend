import { describe, expect, it } from 'vitest';

import {
  activeSignOffEntries,
  formatMedicationLogDate,
  isoToPickerDate,
  pickerValueToIso,
  signOffTimeLabel
} from './medicationLogDate';

import type { MedicationLogEntryDTO } from '@api/types/medicationSupport.dto';

const entry = (
  overrides: Partial<MedicationLogEntryDTO>
): MedicationLogEntryDTO => ({
  id: 'e1',
  logDate: '2026-08-20',
  medicationGiven: 'Ibuprofen',
  dosageGiven: '200mg',
  timeGiven: '9:00 AM',
  byName: 'Jane',
  signerName: 'Jane',
  signerRole: 'INTERNAL_DSP',
  isSignOff: false,
  hasSignature: true,
  voidedAt: null,
  voidReason: null,
  createdAt: '2026-08-20T14:00:00.000Z',
  canModify: true,
  ...overrides
});

describe('medication log date helpers', () => {
  it('round-trips an ISO log date through the picker without shifting the day', () => {
    const picked = isoToPickerDate('2026-08-20');
    expect(picked).not.toBeNull();
    expect(pickerValueToIso(picked)).toBe('2026-08-20');
    expect(pickerValueToIso(new Date(2026, 0, 1, 23, 59))).toBe('2026-01-01');
  });

  it('rejects invalid picker input', () => {
    expect(isoToPickerDate('08/20/2026')).toBeNull();
    expect(pickerValueToIso(null)).toBeNull();
    expect(pickerValueToIso('not a date')).toBeNull();
  });

  it('formats the log date as MM/DD/YY', () => {
    expect(formatMedicationLogDate({ logDate: '2026-08-20' })).toBe(
      '08/20/26'
    );
    expect(
      formatMedicationLogDate({
        logDate: '2026-08-20',
        logDateDisplay: '08/20/26'
      })
    ).toBe('08/20/26');
    expect(formatMedicationLogDate(undefined)).toBe('');
  });

  it('lists only active sign-off entries with their sign-off time', () => {
    const entries = [
      entry({ id: 'med' }),
      entry({ id: 'signed', isSignOff: true, timeGiven: '14:05' }),
      entry({
        id: 'voided',
        isSignOff: true,
        voidedAt: '2026-08-20T20:00:00.000Z'
      })
    ];
    const signOffs = activeSignOffEntries(entries);
    expect(signOffs.map((e) => e.id)).toEqual(['signed']);
    expect(signOffTimeLabel(signOffs[0])).toBe('14:05');
    expect(signOffTimeLabel(entry({ timeGiven: '  ' }))).toBe('—');
  });
});
