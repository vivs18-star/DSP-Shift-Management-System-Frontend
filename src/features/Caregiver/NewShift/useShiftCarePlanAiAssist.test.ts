// @vitest-environment jsdom
import { act, renderHook } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { useShiftCarePlanAiAssist } from './useShiftCarePlanAiAssist';

import type { ShiftCarePlanItemDTO } from '@api/types/shiftCarePlan.dto';

const alignItemMock = vi.hoisted(() =>
  vi.fn().mockResolvedValue({ suggestion: 'Assisted with hand washing.' })
);
const showToastMock = vi.hoisted(() => vi.fn());

vi.mock('@api/shiftCarePlan', () => ({
  useAlignCarePlanItem: () => ({
    mutateAsync: alignItemMock,
    isPending: false
  })
}));

vi.mock('@helper/index', () => ({
  showToast: showToastMock
}));

const pendingItem = {
  id: 'item-1',
  label: 'Practice hand washing',
  status: 'PENDING',
  comment: null,
  commentRequired: true,
  aiFlags: null
} as unknown as ShiftCarePlanItemDTO;

function setup(item: ShiftCarePlanItemDTO = pendingItem) {
  const onItemChange = vi.fn().mockResolvedValue(undefined);
  const hook = renderHook(() =>
    useShiftCarePlanAiAssist({
      visitId: 'visit-1',
      items: [item],
      onItemChange
    })
  );
  return { hook, onItemChange };
}

beforeEach(() => {
  vi.clearAllMocks();
});

describe('useShiftCarePlanAiAssist', () => {
  it('generates for a pending item using the status picked in the completion modal', async () => {
    const { hook } = setup();

    await act(async () => {
      await hook.result.current.generateSuggestion(
        'item-1',
        'draft comment',
        'COMPLETED'
      );
    });

    expect(alignItemMock).toHaveBeenCalledWith({
      visitId: 'visit-1',
      carePlanId: 'item-1',
      status: 'COMPLETED',
      comment: 'draft comment'
    });
    expect(showToastMock).not.toHaveBeenCalled();
  });

  it('passes a skipped status and its draft reason to AI Assist', async () => {
    const { hook } = setup();

    await act(async () => {
      await hook.result.current.generateSuggestion(
        'item-1',
        'Client declined the activity',
        'SKIPPED'
      );
    });

    expect(alignItemMock).toHaveBeenCalledWith({
      visitId: 'visit-1',
      carePlanId: 'item-1',
      status: 'SKIPPED',
      comment: 'Client declined the activity'
    });
  });

  it('still asks for a status when none was picked', async () => {
    const { hook } = setup();

    await act(async () => {
      await hook.result.current.generateSuggestion('item-1');
    });

    expect(alignItemMock).not.toHaveBeenCalled();
    expect(showToastMock).toHaveBeenCalledWith(
      expect.stringContaining('non-pending'),
      'ERROR'
    );
  });

  it('allows custom category statuses for AI Assist', async () => {
    const { hook } = setup();

    await act(async () => {
      await hook.result.current.generateSuggestion(
        'item-1',
        'Partial progress noted',
        'IN_PROGRESS'
      );
    });

    expect(alignItemMock).toHaveBeenCalledWith({
      visitId: 'visit-1',
      carePlanId: 'item-1',
      status: 'IN_PROGRESS',
      comment: 'Partial progress noted'
    });
  });

  it('leaves an unsaved item untouched while storing the suggestion', async () => {
    const { hook, onItemChange } = setup();

    await act(async () => {
      await hook.result.current.generateSuggestion('item-1', '', 'COMPLETED');
    });

    expect(onItemChange).not.toHaveBeenCalled();
    expect(hook.result.current.getPendingSuggestion('item-1')).toBe(
      'Assisted with hand washing.'
    );
  });

  it('accepts a suggestion with the modal status so the item is saved as completed', async () => {
    const { hook, onItemChange } = setup();

    await act(async () => {
      await hook.result.current.acceptSuggestion(
        'item-1',
        'Assisted with hand washing.',
        'COMPLETED'
      );
    });

    expect(onItemChange).toHaveBeenCalledWith(
      'item-1',
      expect.objectContaining({
        status: 'COMPLETED',
        comment: 'Assisted with hand washing.'
      })
    );
  });
});
