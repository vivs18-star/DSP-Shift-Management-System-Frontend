import { describe, expect, it } from 'vitest';

import {
  dateTimeLocalToIso,
  isoToDateTimeLocal,
  readTagOverrides,
  reminderStopFieldTarget,
  stopConditionPatch,
  validateReminderStopConfig,
  validateTagOverrides
} from './notificationReminder';

const TAG_A = '11111111-1111-4111-8111-111111111111';
const TAG_B = '22222222-2222-4222-8222-222222222222';
const TEMPLATE = '33333333-3333-4333-8333-333333333333';

describe('validateTagOverrides', () => {
  it('accepts a missing config', () => {
    expect(validateTagOverrides(undefined)).toBeNull();
    expect(validateTagOverrides(null)).toBeNull();
    expect(validateTagOverrides([])).toBeNull();
  });

  it('mirrors the API checks', () => {
    expect(validateTagOverrides({})).toBe('notList');
    expect(validateTagOverrides([{ tagId: 'bad' }])).toBe('needsTag');
    expect(validateTagOverrides([{ tagId: TAG_A, templateId: 'bad' }])).toBe(
      'invalidTemplate'
    );
    expect(
      validateTagOverrides([{ tagId: TAG_A, repeatIntervalMinutes: 0 }])
    ).toBe('invalidInterval');
    expect(
      validateTagOverrides([
        { tagId: TAG_A, templateId: TEMPLATE },
        { tagId: TAG_B, repeatIntervalMinutes: 2 }
      ])
    ).toBeNull();
  });

  it('rejects duplicate tags and rows missing their override value', () => {
    expect(
      validateTagOverrides([
        { tagId: TAG_A, templateId: TEMPLATE },
        { tagId: TAG_A, templateId: TEMPLATE }
      ])
    ).toBe('duplicateTag');
    expect(validateTagOverrides([{ tagId: TAG_A }], 'template')).toBe(
      'needsTemplate'
    );
    expect(validateTagOverrides([{ tagId: TAG_A }], 'interval')).toBe(
      'needsInterval'
    );
    expect(
      validateTagOverrides(
        [{ tagId: TAG_A, repeatIntervalMinutes: 2 }],
        'interval'
      )
    ).toBeNull();
  });
});

describe('readTagOverrides', () => {
  it('keeps draft rows and drops non-objects', () => {
    expect(
      readTagOverrides([
        { tagId: '' },
        'nope',
        { tagId: TAG_A, templateId: TEMPLATE, repeatIntervalMinutes: '' }
      ])
    ).toEqual([{ tagId: '' }, { tagId: TAG_A, templateId: TEMPLATE }]);
    expect(readTagOverrides('nope')).toEqual([]);
  });
});

describe('validateReminderStopConfig', () => {
  it('allows no stop condition', () => {
    expect(validateReminderStopConfig({})).toBeNull();
    expect(validateReminderStopConfig({ stopCondition: '' })).toBeNull();
  });

  it('requires the input that belongs to each condition', () => {
    expect(validateReminderStopConfig({ stopCondition: 'NOPE' })).toBe(
      'unsupported'
    );
    expect(
      validateReminderStopConfig({ stopCondition: 'UNTIL_FIELD_FILLED' })
    ).toBe('needsField');
    expect(
      validateReminderStopConfig({
        stopCondition: 'UNTIL_FIELD_FILLED',
        stopField: 'notes'
      })
    ).toBeNull();
    expect(
      validateReminderStopConfig({ stopCondition: 'AT_DATETIME', stopAt: 'x' })
    ).toBe('needsDateTime');
    expect(
      validateReminderStopConfig({
        stopCondition: 'AT_DATETIME',
        stopAt: '2030-01-01T10:00:00.000Z'
      })
    ).toBeNull();
    expect(validateReminderStopConfig({ stopCondition: 'AFTER_N_TIMES' })).toBe(
      'needsCount'
    );
    expect(
      validateReminderStopConfig({
        stopCondition: 'AFTER_N_TIMES',
        stopAfterCount: 3
      })
    ).toBeNull();
    expect(
      validateReminderStopConfig({
        stopCondition: 'AFTER_N_TIMES',
        maxAttempts: '5'
      })
    ).toBeNull();
  });
});

describe('stopConditionPatch', () => {
  it('clears the inputs of other conditions', () => {
    expect(stopConditionPatch('AT_DATETIME')).toEqual({
      stopCondition: 'AT_DATETIME',
      stopField: '',
      stopAfterCount: ''
    });
    expect(stopConditionPatch('')).toEqual({
      stopCondition: '',
      stopField: '',
      stopAt: '',
      stopAfterCount: ''
    });
  });
});

describe('reminder helpers', () => {
  it('maps shift targets to the visit record for stop fields', () => {
    expect(reminderStopFieldTarget('SHIFT')).toBe('VISIT');
    expect(reminderStopFieldTarget('SHIFT_DOCUMENTATION')).toBe('VISIT');
    expect(reminderStopFieldTarget('PATIENT')).toBe('PATIENT');
  });

  it('round-trips datetime-local values', () => {
    const iso = dateTimeLocalToIso('2030-05-06T07:08');
    expect(iso).not.toBe('');
    expect(isoToDateTimeLocal(iso)).toBe('2030-05-06T07:08');
    expect(dateTimeLocalToIso('')).toBe('');
    expect(isoToDateTimeLocal('garbage')).toBe('');
  });
});
