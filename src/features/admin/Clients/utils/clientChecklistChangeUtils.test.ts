import { AxiosError, AxiosHeaders } from 'axios';
import { describe, expect, it } from 'vitest';

import {
  buildClientChecklistChanges,
  CHECKLIST_CHANGE_REASON_MAX_LENGTH,
  CHECKLIST_CHANGE_REASON_REQUIRED_CODE,
  getChecklistChangeReasonRequiredChanges,
  validateChecklistChangeReason,
  withChecklistAiHints,
  type ChecklistAiOriginal
} from './clientChecklistChangeUtils';

const oral = {
  id: 'item-1',
  label: 'Cue Bella to take her oral medication',
  actionable: true,
  frequencyKind: 'DAILY',
  category: 'SUPPORT_NEEDS_ADL_IADL',
  categoryColor: '#FFD6F5',
  commentRequired: false,
  timeRequired: false
};

const monitor = {
  id: 'item-2',
  label: 'Monitor Bella and cue her to take a break',
  actionable: true,
  frequencyKind: 'WEEKLY',
  category: 'SUPPORT_NEEDS_ADL_IADL',
  categoryColor: '#FFD6F5',
  commentRequired: false,
  timeRequired: false
};

const axiosError = (status: number, data: unknown) =>
  new AxiosError('Request failed', 'ERR_BAD_REQUEST', undefined, undefined, {
    status,
    statusText: 'Bad Request',
    data,
    headers: {},
    config: { headers: new AxiosHeaders() }
  });

describe('buildClientChecklistChanges', () => {
  it('finds no changes when the checklist is unchanged (order and defaults ignored)', () => {
    expect(
      buildClientChecklistChanges(
        [oral, { ...monitor, commentHelpText: '' }],
        [{ ...monitor, commentHelpText: null, intervalHours: 4 }, { ...oral }]
      )
    ).toEqual([]);
  });

  it('records previous-value edits with before/after per field', () => {
    const changes = buildClientChecklistChanges(
      [oral, monitor],
      [{ ...oral, frequencyKind: 'WEEKLY', commentRequired: true }, monitor]
    );
    expect(changes).toEqual([
      {
        type: 'modified',
        itemId: 'item-1',
        label: oral.label,
        source: 'previous_value',
        fields: [
          { field: 'frequencyKind', before: 'DAILY', after: 'WEEKLY' },
          { field: 'commentRequired', before: false, after: true }
        ]
      }
    ]);
  });

  it('records added and removed items', () => {
    const added = { ...monitor, id: 'item-3', label: 'Brush teeth' };
    const changes = buildClientChecklistChanges([oral, monitor], [oral, added]);
    expect(changes.map((c) => [c.type, c.itemId, c.source])).toEqual([
      ['added', 'item-3', 'manual'],
      ['removed', 'item-2', 'previous_value']
    ]);
  });

  it('counts an applied AI suggestion as a change, with edits made to it', () => {
    const aiOriginals = new Map<string, ChecklistAiOriginal>([
      [
        'ai-1',
        {
          label: 'Offer water',
          frequencyKind: 'ONCE_PER_SHIFT',
          category: 'CHECKLIST'
        }
      ]
    ]);
    const changes = buildClientChecklistChanges(
      [oral],
      [
        oral,
        {
          id: 'ai-1',
          label: 'Offer water',
          frequencyKind: 'EVERY_N_HOURS',
          intervalHours: 4,
          category: 'CHECKLIST'
        }
      ],
      aiOriginals
    );
    expect(changes).toEqual([
      {
        type: 'added',
        itemId: 'ai-1',
        label: 'Offer water',
        source: 'ai_suggestion',
        fields: [
          {
            field: 'frequencyKind',
            before: 'ONCE_PER_SHIFT',
            after: 'EVERY_N_HOURS'
          }
        ]
      }
    ]);
  });

  it('treats a missing stored checklist as empty', () => {
    expect(buildClientChecklistChanges(undefined, [])).toEqual([]);
    expect(buildClientChecklistChanges(null, [oral])).toHaveLength(1);
  });
});

describe('withChecklistAiHints', () => {
  it('adds changeSource/aiOriginal only to unsaved AI items', () => {
    const original: ChecklistAiOriginal = { label: 'Offer water' };
    const hints = new Map([
      ['ai-1', original],
      ['item-1', { label: 'old' }]
    ]);
    const result = withChecklistAiHints(
      [{ id: 'item-1', label: 'a' }, { id: 'ai-1', label: 'Offer water' }],
      hints,
      [oral]
    );
    expect(result[0]).toEqual({ id: 'item-1', label: 'a' });
    expect(result[1]).toEqual({
      id: 'ai-1',
      label: 'Offer water',
      changeSource: 'ai_suggestion',
      aiOriginal: original
    });
  });
});

describe('validateChecklistChangeReason', () => {
  it('requires non-blank text within the API limit', () => {
    expect(validateChecklistChangeReason('   ')).toBe('required');
    expect(validateChecklistChangeReason('New care plan')).toBeNull();
    expect(
      validateChecklistChangeReason(
        'x'.repeat(CHECKLIST_CHANGE_REASON_MAX_LENGTH + 1)
      )
    ).toBe('tooLong');
  });
});

describe('getChecklistChangeReasonRequiredChanges', () => {
  it('reads the change list from the API rejection', () => {
    const error = axiosError(400, {
      success: false,
      message: 'Please enter why this checklist change was made.',
      code: CHECKLIST_CHANGE_REASON_REQUIRED_CODE,
      changes: [
        {
          type: 'modified',
          itemId: 'item-1',
          label: 'Brush teeth',
          source: 'previous_value',
          fields: [{ field: 'frequencyKind', before: 'DAILY', after: 'WEEKLY' }],
          summary: 'Updated "Brush teeth": frequency Daily → Weekly'
        },
        { type: 'bogus' }
      ]
    });
    expect(getChecklistChangeReasonRequiredChanges(error)).toEqual([
      {
        type: 'modified',
        itemId: 'item-1',
        label: 'Brush teeth',
        source: 'previous_value',
        fields: [{ field: 'frequencyKind', before: 'DAILY', after: 'WEEKLY' }]
      }
    ]);
  });

  it('returns null for other errors', () => {
    expect(
      getChecklistChangeReasonRequiredChanges(
        axiosError(400, { message: 'Phone already in use' })
      )
    ).toBeNull();
    expect(getChecklistChangeReasonRequiredChanges(new Error('x'))).toBeNull();
  });
});
