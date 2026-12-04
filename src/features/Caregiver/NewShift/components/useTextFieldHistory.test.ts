// @vitest-environment jsdom
import { act, renderHook } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { useTextFieldHistory } from './useTextFieldHistory';

afterEach(() => {
  vi.useRealTimers();
});

describe('useTextFieldHistory', () => {
  it('debounces typing into a single undo step', () => {
    vi.useFakeTimers();
    const onChange = vi.fn();
    const { result, rerender } = renderHook(
      ({ value }) => useTextFieldHistory(value, onChange),
      { initialProps: { value: 'Hello' } }
    );

    act(() => {
      result.current.applyTyping('Hello world');
    });
    rerender({ value: 'Hello world' });

    act(() => {
      result.current.applyTyping('Hello world!');
    });
    rerender({ value: 'Hello world!' });

    expect(result.current.canUndo).toBe(true);

    act(() => {
      vi.advanceTimersByTime(250);
    });

    act(() => {
      result.current.undo();
    });

    expect(onChange).toHaveBeenLastCalledWith('Hello');
  });

  it('supports redo after undo', () => {
    const onChange = vi.fn();
    const { result, rerender } = renderHook(
      ({ value }) => useTextFieldHistory(value, onChange),
      { initialProps: { value: 'A' } }
    );

    act(() => {
      result.current.commit('B');
    });
    rerender({ value: 'B' });

    act(() => {
      result.current.undo();
    });
    rerender({ value: 'A' });
    expect(onChange).toHaveBeenLastCalledWith('A');
    expect(result.current.canRedo).toBe(true);

    act(() => {
      result.current.redo();
    });
    expect(onChange).toHaveBeenLastCalledWith('B');
  });

  it('checkpoints external value changes such as AI summary replaces', () => {
    const onChange = vi.fn();
    const { result, rerender } = renderHook(
      ({ value }) => useTextFieldHistory(value, onChange),
      { initialProps: { value: 'Handwritten notes' } }
    );

    act(() => {
      result.current.checkpointBeforeExternalChange();
    });
    rerender({ value: 'Brief timeline from this shift: …' });

    expect(result.current.canUndo).toBe(true);

    act(() => {
      result.current.undo();
    });
    expect(onChange).toHaveBeenLastCalledWith('Handwritten notes');

    act(() => {
      result.current.redo();
    });
    expect(onChange).toHaveBeenLastCalledWith(
      'Brief timeline from this shift: …'
    );
  });

  it('clears the redo stack when the user types after undo', () => {
    vi.useFakeTimers();
    const onChange = vi.fn();
    const { result, rerender } = renderHook(
      ({ value }) => useTextFieldHistory(value, onChange),
      { initialProps: { value: 'One' } }
    );

    act(() => {
      result.current.commit('Two');
    });
    rerender({ value: 'Two' });

    act(() => {
      result.current.undo();
    });
    rerender({ value: 'One' });
    expect(result.current.canRedo).toBe(true);

    act(() => {
      result.current.applyTyping('One edited');
    });
    rerender({ value: 'One edited' });

    expect(result.current.canRedo).toBe(false);
  });
});
