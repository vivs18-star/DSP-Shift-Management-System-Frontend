// @vitest-environment jsdom
import { act, renderHook, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { usePreviousSessionReview } from './usePreviousSessionReview';

import type { PreviousSessionReviewDTO } from '@api/types/previousSessionReview.dto';
import type { ShiftCarePlanItemDTO } from '@api/types/shiftCarePlan.dto';

const queryState = vi.hoisted(() => ({
  data: null as PreviousSessionReviewDTO | null,
  isLoading: false,
  isError: false,
  isFetched: true,
  refetch: vi.fn()
}));

const applyShiftAutofillMock = vi.hoisted(() =>
  vi.fn().mockResolvedValue({
    notesRephrased: false,
    notesRephraseFailed: false
  })
);

vi.mock('@api/previousSessionReview', () => ({
  useGetPreviousSessionReview: vi.fn(() => queryState)
}));

vi.mock('../utils/shiftAutofillUtils', async () => {
  const actual = await vi.importActual<
    typeof import('../utils/shiftAutofillUtils')
  >('../utils/shiftAutofillUtils');
  return {
    ...actual,
    applyShiftAutofill: applyShiftAutofillMock
  };
});

const review: PreviousSessionReviewDTO = {
  sourceVisitId: 'source-1',
  sourceDsp: { id: 'dsp-1', firstName: 'Dana', lastName: 'DSP' },
  endedAt: '2026-08-06T10:00:00.000Z',
  submittedAt: '2026-08-06T10:10:00.000Z',
  canAutofill: true,
  completedItems: [
    {
      sourceLabelKey: 'label-1',
      label: 'Medication',
      status: 'COMPLETED',
      comment: 'Given'
    }
  ],
  summaryNotes: 'Prior notes',
  visitPrefill: {
    serviceType: 'wellness_check',
    notes: 'Prior visit notes',
    clientPresent: true,
    clientPresentNote: 'Present',
    medicationReviewed: true,
    medicationReviewedNote: 'Reviewed',
    followUp: false,
    followUpNote: null,
    safetyCheck: true,
    safetyCheckNote: 'Safe'
  }
};

const carePlanItem: ShiftCarePlanItemDTO = {
  id: 'item-1',
  snapshotId: 'snapshot-1',
  visitId: 'visit-1',
  clientId: 'client-1',
  sourceLabelKey: 'label-1',
  label: 'Medication',
  frequencyKind: 'DAILY',
  commentRequired: false,
  status: 'PENDING',
  completedAt: null,
  completedByUserId: null,
  comment: null,
  clientUpdatedAt: '2026-08-07T00:00:00.000Z'
};

describe('usePreviousSessionReview', () => {
  beforeEach(() => {
    queryState.data = review;
    queryState.isLoading = false;
    queryState.isError = false;
    queryState.isFetched = true;
    queryState.refetch = vi.fn();
    applyShiftAutofillMock.mockClear();
    localStorage.clear();
  });

  afterEach(() => {
    vi.clearAllMocks();
  });

  it('auto-opens the prompt for an unacked prior review after fetch completes', async () => {
    const { result } = renderHook(() =>
      usePreviousSessionReview({
        visitId: 'visit-1',
        shiftRunning: true,
        handoffBlocksPrompt: false
      })
    );

    await waitFor(() => expect(result.current.isPromptOpen).toBe(true));
    expect(result.current.hasPrior).toBe(true);
    expect(result.current.isFetched).toBe(true);
    expect(result.current.showHeaderButton).toBe(true);
  });

  it('does not auto-open the prompt while handoff acknowledge blocks it', () => {
    const { result } = renderHook(() =>
      usePreviousSessionReview({
        visitId: 'visit-1',
        shiftRunning: true,
        handoffBlocksPrompt: true
      })
    );

    expect(result.current.isPromptOpen).toBe(false);
    expect(result.current.hasPrior).toBe(true);
  });

  it('acks on review and opens the preview', async () => {
    const { result } = renderHook(() =>
      usePreviousSessionReview({
        visitId: 'visit-1',
        shiftRunning: true,
        handoffBlocksPrompt: false
      })
    );

    await waitFor(() => expect(result.current.isPromptOpen).toBe(true));

    act(() => result.current.onReview());

    expect(localStorage.getItem('previous-session-review-ack-visit-1')).toBe(
      '1'
    );
    expect(result.current.isPromptOpen).toBe(false);
    expect(result.current.isPreviewOpen).toBe(true);
  });

  it('acks on dismiss without opening preview', async () => {
    const { result } = renderHook(() =>
      usePreviousSessionReview({
        visitId: 'visit-1',
        shiftRunning: true,
        handoffBlocksPrompt: false
      })
    );

    await waitFor(() => expect(result.current.isPromptOpen).toBe(true));

    act(() => result.current.onDismiss());

    expect(localStorage.getItem('previous-session-review-ack-visit-1')).toBe(
      '1'
    );
    expect(result.current.isPromptOpen).toBe(false);
    expect(result.current.isPreviewOpen).toBe(false);
  });

  it('applies autofill and closes preview on success', async () => {
    const { result } = renderHook(() =>
      usePreviousSessionReview({
        visitId: 'visit-1',
        shiftRunning: true,
        handoffBlocksPrompt: false
      })
    );

    act(() => result.current.openPreview());

    const setValue = vi.fn();
    const handleItemChange = vi.fn().mockResolvedValue(undefined);

    await act(async () => {
      const output = await result.current.onAutoFill({
        setValue,
        handleItemChange,
        typeOptions: [],
        carePlanItems: [carePlanItem]
      });
      expect(output).toEqual({
        notesRephrased: false,
        notesRephraseFailed: false
      });
    });

    expect(applyShiftAutofillMock).toHaveBeenCalledWith(
      expect.objectContaining({
        candidate: expect.objectContaining({
          sourceVisitId: 'source-1',
          itemPrefill: []
        }),
        setValue,
        handleItemChange,
        typeOptions: [],
        carePlanItems: [carePlanItem]
      })
    );
    expect(result.current.isPreviewOpen).toBe(false);
  });

  it('exposes retry after fetch errors without forcing a permanent latch', () => {
    queryState.data = null;
    queryState.isError = true;
    queryState.isFetched = true;

    const { result } = renderHook(() =>
      usePreviousSessionReview({
        visitId: 'visit-1',
        shiftRunning: true,
        handoffBlocksPrompt: false
      })
    );

    expect(result.current.hasError).toBe(true);
    expect(result.current.hasPrior).toBe(false);
    expect(result.current.showHeaderButton).toBe(true);
    expect(result.current.isPromptOpen).toBe(false);

    act(() => result.current.openPreview());
    expect(result.current.isPreviewOpen).toBe(true);

    result.current.retry();

    expect(queryState.refetch).toHaveBeenCalledTimes(1);
  });
});
