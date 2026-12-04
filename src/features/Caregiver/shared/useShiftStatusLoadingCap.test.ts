// @vitest-environment jsdom
import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import {
  resetShiftStatusPendingClock,
  SHIFT_STATUS_LOADING_MAX_MS
} from './shiftStatusGate';
import { useShiftStatusLoadingCap } from './useShiftStatusLoadingCap';

type Props = { waiting: boolean; settled: boolean; budget: number };

const render = (initial: Props) =>
  renderHook(
    ({ waiting, settled, budget }: Props) =>
      useShiftStatusLoadingCap('dsp-1', waiting, settled, budget),
    { initialProps: initial }
  );

describe('useShiftStatusLoadingCap (#1074)', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    resetShiftStatusPendingClock();
  });

  afterEach(() => {
    vi.useRealTimers();
    resetShiftStatusPendingClock();
  });

  const base: Props = {
    waiting: true,
    settled: false,
    budget: SHIFT_STATUS_LOADING_MAX_MS
  };

  it('times out once the budget has elapsed', () => {
    const { result } = render(base);
    expect(result.current).toBe(false);
    act(() => {
      vi.advanceTimersByTime(SHIFT_STATUS_LOADING_MAX_MS);
    });
    expect(result.current).toBe(true);
  });

  it('does not restart the budget when the screen remounts', () => {
    const first = render(base);
    act(() => {
      vi.advanceTimersByTime(SHIFT_STATUS_LOADING_MAX_MS - 1_000);
    });
    first.unmount();

    const second = render(base);
    expect(second.result.current).toBe(false);
    act(() => {
      vi.advanceTimersByTime(1_000);
    });
    expect(second.result.current).toBe(true);
  });

  it('does not restart the budget when the gate flaps between waiting and open', () => {
    const { result, rerender } = render(base);
    act(() => {
      vi.advanceTimersByTime(SHIFT_STATUS_LOADING_MAX_MS - 1_000);
    });
    rerender({ ...base, waiting: false });
    expect(result.current).toBe(false);
    rerender(base);
    act(() => {
      vi.advanceTimersByTime(1_000);
    });
    expect(result.current).toBe(true);
  });

  it('never reports a timeout once the first sync settled', () => {
    const { result, rerender } = render(base);
    act(() => {
      vi.advanceTimersByTime(SHIFT_STATUS_LOADING_MAX_MS);
    });
    rerender({ ...base, settled: true });
    expect(result.current).toBe(false);
  });
});
