// @vitest-environment jsdom
import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import {
  resetQaForcedLoadingClock,
  restartQaForcedLoadingClock,
  useQaForcedLoadingCap
} from './useQaForcedLoadingCap';

beforeEach(() => {
  vi.useFakeTimers();
  resetQaForcedLoadingClock();
});

afterEach(() => {
  vi.useRealTimers();
  resetQaForcedLoadingClock();
});

describe('useQaForcedLoadingCap (#1122)', () => {
  it('is false when the forced load is not active', () => {
    const { result } = renderHook(() => useQaForcedLoadingCap(false, 1_000));
    act(() => {
      vi.advanceTimersByTime(5_000);
    });
    expect(result.current).toBe(false);
  });

  it('ends the forced spinner after its budget, and Retry restarts it', () => {
    const { result } = renderHook(() => useQaForcedLoadingCap(true, 1_000));
    expect(result.current).toBe(false);
    act(() => {
      vi.advanceTimersByTime(1_000);
    });
    expect(result.current).toBe(true);

    act(() => {
      restartQaForcedLoadingClock();
    });
    expect(result.current).toBe(false);
    act(() => {
      vi.advanceTimersByTime(1_000);
    });
    expect(result.current).toBe(true);
  });
});
