// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';

import {
  formatContactNotesDate,
  formatRecordedByName,
  normalizeContactNotesRow
} from './clientContactNotes.constants';

describe('clientContactNotes.constants', () => {
  it('formats contact note dates', () => {
    expect(formatContactNotesDate(null)).toBe('—');
    expect(formatContactNotesDate('2020-01-15T10:00:00.000Z')).toContain(
      '2020'
    );
  });

  it('formats recorded by name with email fallback', () => {
    expect(
      formatRecordedByName({
        id: '1',
        callDateTime: '2020-01-15T10:00:00.000Z',
        createdAt: '2020-01-15T10:01:00.000Z',
        recordedByName: 'Jane Admin'
      })
    ).toBe('Jane Admin');
    expect(
      formatRecordedByName({
        id: '1',
        callDateTime: '2020-01-15T10:00:00.000Z',
        createdAt: '2020-01-15T10:01:00.000Z',
        recordedByEmail: 'admin@example.com'
      })
    ).toBe('admin@example.com');
  });

  it('normalizes empty strings to null', () => {
    expect(
      normalizeContactNotesRow({
        id: '1',
        callDateTime: '2020-01-15T10:00:00.000Z',
        createdAt: '2020-01-15T10:01:00.000Z',
        notes: '  ',
        concerns: 'Concern'
      })
    ).toEqual(
      expect.objectContaining({
        notes: null,
        concerns: 'Concern'
      })
    );
  });
});
