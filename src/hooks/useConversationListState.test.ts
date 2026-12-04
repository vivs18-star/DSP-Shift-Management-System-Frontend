// @vitest-environment jsdom
import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import {
  CONVERSATION_LIST_MAX_SKELETON_MS,
  useConversationListState
} from './useConversationListState';

type Props = { isLoading: boolean; isError: boolean; count: number };

const render = (initialProps: Props) =>
  renderHook((props: Props) => useConversationListState(props), {
    initialProps
  });

beforeEach(() => {
  vi.useFakeTimers();
});

afterEach(() => {
  vi.useRealTimers();
});

describe('useConversationListState (#1028)', () => {
  it('shows skeletons while the load is in flight', () => {
    const { result } = render({ isLoading: true, isError: false, count: 0 });
    expect(result.current).toBe('loading');
  });

  it('falls back to the empty state when the load hangs past the max wait', () => {
    const { result } = render({ isLoading: true, isError: false, count: 0 });
    act(() => {
      vi.advanceTimersByTime(CONVERSATION_LIST_MAX_SKELETON_MS - 1);
    });
    expect(result.current).toBe('loading');
    act(() => {
      vi.advanceTimersByTime(1);
    });
    expect(result.current).toBe('empty');
  });

  it('resolves a failed load to the empty state', () => {
    const { result, rerender } = render({
      isLoading: true,
      isError: false,
      count: 0
    });
    rerender({ isLoading: false, isError: true, count: 0 });
    expect(result.current).toBe('empty');
  });

  it('renders the list on success, even after the max wait elapsed', () => {
    const { result, rerender } = render({
      isLoading: true,
      isError: false,
      count: 0
    });
    act(() => {
      vi.advanceTimersByTime(CONVERSATION_LIST_MAX_SKELETON_MS);
    });
    expect(result.current).toBe('empty');
    rerender({ isLoading: false, isError: false, count: 2 });
    expect(result.current).toBe('list');
  });

  it('shows skeletons again for a fresh load after a hung one', () => {
    const { result, rerender } = render({
      isLoading: true,
      isError: false,
      count: 0
    });
    act(() => {
      vi.advanceTimersByTime(CONVERSATION_LIST_MAX_SKELETON_MS);
    });
    rerender({ isLoading: false, isError: true, count: 0 });
    rerender({ isLoading: true, isError: false, count: 0 });
    expect(result.current).toBe('loading');
  });
});
