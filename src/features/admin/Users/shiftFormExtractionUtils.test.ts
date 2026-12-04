import { describe, expect, it } from 'vitest';

import type { ShiftFormExtractionDTO } from '@api/types/shiftForm.dto';

import {
  findDuplicateShiftError,
  findShiftOverlapError,
  isDurationOnlyIntervalValue,
  formatExtractionDateForInput,
  normalizeExtractionDateFields,
  normalizeExtractionIntervalFields,
  parseIntervalEntriesFromValueText,
  validateIntervalFieldFormat,
  validateIntervalEntriesWithinShiftBounds,
  validateIntervalsWithinShift,
  validateShiftTimeOrder
} from './shiftFormExtractionUtils';

const baseExtraction = {
  schema_version: '2.0' as const,
  dsp_id: 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa',
  client_id: 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb',
  summary: {
    page_count: 1,
    definition_hash: 'abc',
    review_required: false,
    warnings: []
  },
  fields: [
    {
      key: 'date',
      value: '2026-09-08',
      values: null,
      state: 'observed' as const,
      confidence: 1,
      source: 'manual'
    },
    {
      key: 'start_time',
      value: '09:00',
      values: null,
      state: 'observed' as const,
      confidence: 1,
      source: 'manual'
    },
    {
      key: 'end_time',
      value: '11:30',
      values: null,
      state: 'observed' as const,
      confidence: 1,
      source: 'manual'
    }
  ]
} satisfies ShiftFormExtractionDTO;

describe('shiftFormExtractionUtils timing validation', () => {
  it('rejects lunch/break outside shift bounds', () => {
    const extraction: ShiftFormExtractionDTO = {
      ...baseExtraction,
      fields: [
        ...baseExtraction.fields,
        {
          key: 'lunch',
          value: '1 hour',
          values: {
            entries: [{ startTime: '12:00', endTime: '13:00' }]
          },
          state: 'observed',
          confidence: 1,
          source: 'manual'
        }
      ]
    };

    const errors = validateIntervalsWithinShift(extraction, 'America/New_York', {
      outsideShift: 'Outside shift',
      timeRangeFormat: 'Use time range format'
    });
    expect(errors.lunch).toBe('Outside shift');
  });

  it('accepts lunch/break inside shift bounds', () => {
    const extraction: ShiftFormExtractionDTO = {
      ...baseExtraction,
      fields: [
        ...baseExtraction.fields,
        {
          key: 'break',
          value: '15 minutes',
          values: {
            entries: [{ startTime: '10:00', endTime: '10:15' }]
          },
          state: 'observed',
          confidence: 1,
          source: 'manual'
        }
      ]
    };

    const errors = validateIntervalsWithinShift(extraction, 'America/New_York', {
      outsideShift: 'Outside shift',
      timeRangeFormat: 'Use time range format'
    });
    expect(errors.break).toBeUndefined();
  });

  it('flags duration-only lunch/break values', () => {
    const field = {
      key: 'break',
      value: '30 mins',
      values: null,
      state: 'observed' as const,
      confidence: 1,
      source: 'manual'
    };
    expect(isDurationOnlyIntervalValue('30 mins')).toBe(true);
    expect(validateIntervalFieldFormat(field, 'Use time range')).toBe(
      'Use time range'
    );
  });

  it('parses time-range text into structured entries', () => {
    const parsed = parseIntervalEntriesFromValueText('08:49 – 08:59');
    expect(parsed).toHaveLength(1);
    expect(parsed[0]?.startTime).toBe('08:49');
    expect(parsed[0]?.endTime).toBe('08:59');
  });

  it('formats extracted US dates for HTML date inputs', () => {
    expect(formatExtractionDateForInput('09/11/2026')).toBe('2026-09-11');
    expect(formatExtractionDateForInput('2026-09-11')).toBe('2026-09-11');
  });

  it('normalizes date fields after extraction', () => {
    const extraction: ShiftFormExtractionDTO = {
      ...baseExtraction,
      fields: baseExtraction.fields.map((field) =>
        field.key === 'date' ? { ...field, value: '09/11/2026' } : field
      )
    };
    const normalized = normalizeExtractionDateFields(extraction);
    const date = normalized.fields.find((field) => field.key === 'date');
    expect(date?.value).toBe('2026-09-11');
  });

  it('parses "to" time-range text from shift form PDFs', () => {
    const parsed = parseIntervalEntriesFromValueText('13:00 to 13:30');
    expect(parsed).toHaveLength(1);
    expect(parsed[0]?.startTime).toBe('13:00');
    expect(parsed[0]?.endTime).toBe('13:30');
  });

  it('normalizes text time ranges before validation', () => {
    const extraction: ShiftFormExtractionDTO = {
      ...baseExtraction,
      fields: [
        ...baseExtraction.fields,
        {
          key: 'lunch',
          value: '08:49 – 08:59',
          values: null,
          state: 'observed',
          confidence: 1,
          source: 'manual'
        }
      ]
    };
    const normalized = normalizeExtractionIntervalFields(extraction);
    const lunch = normalized.fields.find((field) => field.key === 'lunch');
    expect(lunch?.values?.entries).toHaveLength(1);
  });

  it('detects overlapping shifts on the same date', () => {
    const extraction = baseExtraction;
    const overlaps = findShiftOverlapError(
      extraction,
      [
        {
          startedAt: '2026-09-08T14:00:00.000Z',
          endedAt: '2026-09-08T16:00:00.000Z',
          status: 'COMPLETED',
          dateOfService: '2026-09-08'
        }
      ],
      'America/New_York'
    );
    expect(overlaps).toBe(true);
  });

  it('allows back-to-back shifts with no overlap', () => {
    const extraction = baseExtraction;
    const overlaps = findShiftOverlapError(
      extraction,
      [
        {
          startedAt: '2026-09-08T12:30:00.000Z',
          endedAt: '2026-09-08T13:00:00.000Z',
          status: 'COMPLETED',
          dateOfService: '2026-09-08'
        }
      ],
      'America/New_York'
    );
    expect(overlaps).toBe(false);
  });

  it('allows evening shift after a morning shift on the same date', () => {
    const extraction: ShiftFormExtractionDTO = {
      ...baseExtraction,
      fields: baseExtraction.fields.map((field) =>
        field.key === 'start_time'
          ? { ...field, value: '18:00' }
          : field.key === 'end_time'
            ? { ...field, value: '18:30' }
            : field
      )
    };

    const overlaps = findShiftOverlapError(
      extraction,
      [
        {
          startedAt: '2026-09-08T02:30:00.000Z',
          endedAt: '2026-09-08T11:00:00.000Z',
          status: 'COMPLETED',
          dateOfService: '2026-09-08'
        }
      ],
      'Asia/Kolkata'
    );
    expect(overlaps).toBe(false);
  });

  it('rejects end time before start time on the same date', () => {
    const extraction: ShiftFormExtractionDTO = {
      ...baseExtraction,
      fields: baseExtraction.fields.map((field) =>
        field.key === 'start_time'
          ? { ...field, value: '17:00' }
          : field.key === 'end_time'
            ? { ...field, value: '16:30' }
            : field
      )
    };

    const errors = validateShiftTimeOrder(
      extraction,
      'Asia/Kolkata',
      'End time must be after start time.'
    );
    expect(errors.end_time).toBe('End time must be after start time.');
    expect(
      findShiftOverlapError(
        extraction,
        [
          {
            startedAt: '2026-09-08T11:30:00.000Z',
            endedAt: '2026-09-08T11:00:00.000Z',
            status: 'COMPLETED',
            dateOfService: '2026-09-08'
          }
        ],
        'Asia/Kolkata'
      )
    ).toBe(false);
  });

  it('detects duplicate shifts with identical date and times', () => {
    const extraction: ShiftFormExtractionDTO = {
      ...baseExtraction,
      fields: baseExtraction.fields.map((field) =>
        field.key === 'date'
          ? { ...field, value: '2026-09-12' }
          : field.key === 'start_time'
            ? { ...field, value: '17:00' }
            : field.key === 'end_time'
              ? { ...field, value: '16:30' }
              : field
      )
    };

    expect(
      findDuplicateShiftError(
        extraction,
        [
          {
            startedAt: '2026-09-12T11:30:00.000Z',
            endedAt: '2026-09-12T11:00:00.000Z',
            status: 'COMPLETED',
            dateOfService: '2026-09-12'
          }
        ],
        'Asia/Kolkata'
      )
    ).toBe(true);
  });

  it('validates interval modal entries against shift bounds', () => {
    const error = validateIntervalEntriesWithinShiftBounds(
      [{ id: '1', startTime: '12:00', endTime: '12:30' }],
      '2026-09-08',
      '09:00',
      '11:30',
      'America/New_York',
      'Outside shift'
    );
    expect(error).toBe('Outside shift');
  });
});
