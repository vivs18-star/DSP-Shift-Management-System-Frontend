// @vitest-environment jsdom
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';

import '@/i18n';

import AiNoteReviewPanel from './AiNoteReviewPanel';

const showToastMock = vi.hoisted(() => vi.fn());
vi.mock('@/helper', () => ({ showToast: showToastMock }));

afterEach(() => {
  cleanup();
  showToastMock.mockReset();
});

describe('AiNoteReviewPanel', () => {
  it('shows the suggestion with the optional disclaimer and Apply / Keep Original / Copy', async () => {
    const user = userEvent.setup();
    const onApply = vi.fn();
    const onKeepOriginal = vi.fn();
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, 'clipboard', {
      value: { writeText },
      configurable: true
    });

    render(
      <AiNoteReviewPanel
        status="ready"
        suggestion="  The client ate lunch and went for a walk.  "
        onApply={onApply}
        onKeepOriginal={onKeepOriginal}
      />
    );

    expect(screen.getByText('Grammar & Clarity Suggestions')).toBeTruthy();
    expect(
      screen.getByTestId('ai-note-review-suggestion').textContent
    ).toBe('The client ate lunch and went for a walk.');
    expect(screen.getByText(/^AI suggestions are optional/)).toBeTruthy();

    await user.click(screen.getByRole('button', { name: /^copy$/i }));
    await waitFor(() =>
      expect(writeText).toHaveBeenCalledWith(
        'The client ate lunch and went for a walk.'
      )
    );

    await user.click(screen.getByRole('button', { name: /^apply$/i }));
    expect(onApply).toHaveBeenCalledWith(
      'The client ate lunch and went for a walk.'
    );

    await user.click(screen.getByRole('button', { name: /^keep original$/i }));
    expect(onKeepOriginal).toHaveBeenCalledTimes(1);
  });

  it('shows a loading state without actions', () => {
    render(
      <AiNoteReviewPanel
        status="loading"
        onApply={vi.fn()}
        onKeepOriginal={vi.fn()}
      />
    );

    expect(screen.getByRole('status')).toBeTruthy();
    expect(screen.queryByRole('button', { name: /^apply$/i })).toBeNull();
  });

  it('shows the empty state when nothing was suggested', () => {
    render(
      <AiNoteReviewPanel
        status="empty"
        onApply={vi.fn()}
        onKeepOriginal={vi.fn()}
      />
    );

    expect(
      screen.getByText('No grammar or clarity improvements were suggested.')
    ).toBeTruthy();
    expect(screen.queryByRole('button', { name: /^apply$/i })).toBeNull();
  });

  it('shows the error state with a retry action', async () => {
    const user = userEvent.setup();
    const onRetry = vi.fn();

    render(
      <AiNoteReviewPanel
        status="error"
        onApply={vi.fn()}
        onKeepOriginal={vi.fn()}
        onRetry={onRetry}
      />
    );

    expect(
      screen.getByText(/^Unable to generate suggestions at this time/)
    ).toBeTruthy();
    await user.click(screen.getByRole('button', { name: /^try again$/i }));
    expect(onRetry).toHaveBeenCalledTimes(1);
  });
});
