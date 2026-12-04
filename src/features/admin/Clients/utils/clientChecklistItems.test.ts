import { describe, expect, it } from 'vitest';

import {
  buildClientChecklistLabels,
  clientChecklistRowsKey,
  ensureCarePlanItemId,
  findInvalidChecklistTiming,
  isCarePlanItemUuid,
  isStoredChecklistItem,
  parseCarePlanLabelText,
  parseClientChecklistRows,
  withChecklistItemDocumentLink
} from './clientChecklistItems';

const UUID_A = '11111111-1111-4111-8111-111111111111';
const UUID_B = '22222222-2222-4222-8222-222222222222';

const storedSupport = {
  id: UUID_A,
  label: 'Assist with meals',
  actionable: true,
  frequencyKind: 'EVERY_N_HOURS',
  intervalHours: 4,
  commentRequired: true,
  timeRequired: false,
  category: 'goals',
  categoryColor: '#FFD6F5'
};

const storedOther = {
  id: UUID_B,
  label: 'Water the plants',
  actionable: true,
  frequencyKind: 'ONCE_PER_SHIFT',
  category: 'OTHER',
  categoryColor: '#FFFFFF'
};

describe('parseCarePlanLabelText', () => {
  it('reads strings, label objects and anything else', () => {
    expect(parseCarePlanLabelText('  Walk  ')).toBe('Walk');
    expect(parseCarePlanLabelText({ label: ' Bathe ' })).toBe('Bathe');
    expect(parseCarePlanLabelText(null)).toBe('');
    expect(parseCarePlanLabelText(42)).toBe('42');
  });
});

describe('ensureCarePlanItemId', () => {
  it('keeps a UUID and replaces anything else with a UUID', () => {
    expect(ensureCarePlanItemId(UUID_A)).toBe(UUID_A);
    const generated = ensureCarePlanItemId('cp-0');
    expect(generated).not.toBe('cp-0');
    expect(isCarePlanItemUuid(generated)).toBe(true);
  });
});

describe('parseClientChecklistRows', () => {
  it('splits stored items into care supports and Other rows', () => {
    const { carePlanItems, otherChecklistItems } = parseClientChecklistRows([
      storedSupport,
      storedOther
    ]);
    expect(carePlanItems).toHaveLength(1);
    expect(carePlanItems[0]).toMatchObject({
      id: UUID_A,
      label: 'Assist with meals',
      frequencyKind: 'EVERY_N_HOURS',
      intervalHours: 4,
      commentRequired: true,
      category: 'GOALS'
    });
    expect(otherChecklistItems.map((row) => row.id)).toEqual([UUID_B]);
  });

  it('accepts legacy string labels and drops blank ones', () => {
    const { carePlanItems, otherChecklistItems } = parseClientChecklistRows([
      'Legacy item',
      '   ',
      { label: '' }
    ]);
    expect(carePlanItems).toHaveLength(1);
    expect(carePlanItems[0]).toMatchObject({
      label: 'Legacy item',
      category: 'CHECKLIST',
      frequencyKind: 'ONCE_PER_SHIFT'
    });
    expect(otherChecklistItems).toEqual([]);
  });

  it('returns empty lists for a missing checklist', () => {
    expect(parseClientChecklistRows(undefined)).toEqual({
      carePlanItems: [],
      otherChecklistItems: []
    });
  });
});

describe('buildClientChecklistLabels', () => {
  it('round-trips stored items and forces the Other category', () => {
    const { carePlanItems, otherChecklistItems } = parseClientChecklistRows([
      storedSupport,
      { ...storedOther, categoryColor: '#123456' }
    ]);
    const labels = buildClientChecklistLabels(
      carePlanItems,
      otherChecklistItems
    );
    expect(labels).toHaveLength(2);
    expect(labels[0]).toMatchObject({
      id: UUID_A,
      label: 'Assist with meals',
      intervalHours: 4,
      category: 'GOALS',
      categoryColor: '#FFD6F5'
    });
    expect(labels[0]).not.toHaveProperty('timesPerDay');
    expect(labels[1]).toMatchObject({
      id: UUID_B,
      category: 'OTHER',
      categoryColor: '#FFFFFF'
    });
  });

  it('snapshots System Settings colours by category', () => {
    const { carePlanItems } = parseClientChecklistRows([storedSupport]);
    const [label] = buildClientChecklistLabels(carePlanItems, [], {
      categoryColorByKey: new Map([['GOALS', '#000000']])
    });
    expect(label.categoryColor).toBe('#000000');
  });

  it('gives new rows a UUID only when ensureIds is on', () => {
    const row = {
      id: 'cp-0',
      label: 'New item',
      actionable: true,
      category: 'CHECKLIST'
    };
    const [withId] = buildClientChecklistLabels([row], []);
    expect(isCarePlanItemUuid(withId.id)).toBe(true);
    const [kept] = buildClientChecklistLabels([row], [], { ensureIds: false });
    expect(kept.id).toBe('cp-0');
  });

  it('skips rows without a label', () => {
    expect(
      buildClientChecklistLabels(
        [{ id: UUID_A, label: '  ', actionable: true }],
        [{ id: UUID_B, label: '', actionable: true }]
      )
    ).toEqual([]);
  });
});

describe('clientChecklistRowsKey', () => {
  it('is equal for the same rows and changes with edits', () => {
    const { carePlanItems, otherChecklistItems } = parseClientChecklistRows([
      storedSupport,
      storedOther
    ]);
    const base = clientChecklistRowsKey(carePlanItems, otherChecklistItems);
    expect(
      clientChecklistRowsKey([...carePlanItems], [...otherChecklistItems])
    ).toBe(base);
    expect(
      clientChecklistRowsKey(
        [{ ...carePlanItems[0], label: 'Changed' }],
        otherChecklistItems
      )
    ).not.toBe(base);
    expect(
      clientChecklistRowsKey(carePlanItems, otherChecklistItems, ['Custom'])
    ).not.toBe(base);
  });
});

describe('structured timing (Ticket 2.6)', () => {
  it('round-trips intervalDays / dayOfWeek only for their timing', () => {
    const { carePlanItems } = parseClientChecklistRows([
      {
        id: UUID_A,
        label: 'Change linen',
        frequencyKind: 'EVERY_X_DAYS',
        intervalDays: 3,
        dayOfWeek: 2
      },
      { id: UUID_B, label: 'Laundry', frequencyKind: 'WEEKLY', dayOfWeek: 5 }
    ]);
    expect(carePlanItems[0]).toMatchObject({ intervalDays: 3 });
    expect(carePlanItems[0]).not.toHaveProperty('dayOfWeek');
    const labels = buildClientChecklistLabels(carePlanItems, []);
    expect(labels[0]).toMatchObject({
      frequencyKind: 'EVERY_X_DAYS',
      intervalDays: 3
    });
    expect(labels[0]).not.toHaveProperty('dayOfWeek');
    expect(labels[1]).toMatchObject({ frequencyKind: 'WEEKLY', dayOfWeek: 5 });
    expect(labels[1]).not.toHaveProperty('intervalDays');
  });

  it('maps legacy free-text timing and never sends it back', () => {
    const { carePlanItems } = parseClientChecklistRows([
      { id: UUID_A, label: 'Trim nails', frequency: 'every 7 days' },
      { id: UUID_B, label: 'Vitals', frequency: 'at shift start' }
    ]);
    expect(carePlanItems[0]).toMatchObject({
      frequencyKind: 'EVERY_X_DAYS',
      intervalDays: 7,
      frequency: ''
    });
    expect(carePlanItems[1]).toMatchObject({
      frequencyKind: 'AT_SHIFT_START'
    });
    const labels = buildClientChecklistLabels(carePlanItems, []);
    labels.forEach((label) => expect(label).not.toHaveProperty('frequency'));
  });

  it('finds rows whose timing cannot be saved', () => {
    expect(
      findInvalidChecklistTiming([
        { id: UUID_A, label: 'Walk', actionable: true, frequencyKind: 'DAILY' }
      ])
    ).toBeNull();
    const invalid = findInvalidChecklistTiming([
      { id: UUID_A, label: 'Walk', actionable: true, frequencyKind: 'DAILY' },
      {
        id: UUID_B,
        label: 'Linen',
        actionable: true,
        frequencyKind: 'EVERY_X_DAYS',
        intervalDays: null
      }
    ]);
    expect(invalid?.row.id).toBe(UUID_B);
    expect(invalid?.error).toBe('intervalDaysRequired');
  });
});

describe('withChecklistItemDocumentLink / isStoredChecklistItem', () => {
  const link = { type: 'CARE_PLAN', fileId: 'file-1' };

  it('replaces only the addressed item link', () => {
    const next = withChecklistItemDocumentLink(
      [storedSupport, storedOther],
      UUID_A,
      link as never
    );
    expect(next[0]).toMatchObject({ id: UUID_A, documentLink: link });
    expect(next[1]).toBe(storedOther);
  });

  it('clears the link with null', () => {
    const [item] = withChecklistItemDocumentLink(
      [{ ...storedSupport, documentLink: link }],
      UUID_A,
      null
    );
    expect((item as { documentLink: unknown }).documentLink).toBeNull();
  });

  it('knows which ids are stored', () => {
    expect(isStoredChecklistItem([storedSupport, 'legacy'], UUID_A)).toBe(true);
    expect(isStoredChecklistItem([storedSupport, null], UUID_B)).toBe(false);
  });
});
