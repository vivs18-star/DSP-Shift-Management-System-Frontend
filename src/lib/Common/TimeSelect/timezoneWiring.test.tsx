// @vitest-environment jsdom
import { act, cleanup, render } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { setPreferredTimezone } from '@/helper/preferredTimezone';

import TimeSelect from './index';

const { datePickerProps } = vi.hoisted(() => ({
  datePickerProps: {
    current: null as null | {
      selected: Date | null;
      onChange: (date: Date | null) => void;
    }
  }
}));

vi.mock('react-datepicker', async () => {
  const React = await import('react');

  return {
    default: React.forwardRef(
      (
        props: {
          selected: Date | null;
          onChange: (date: Date | null) => void;
        },
        ref
      ) => {
        datePickerProps.current = props;
        React.useImperativeHandle(ref, () => ({
          input: null,
          setFocus: vi.fn(),
          setOpen: vi.fn()
        }));
        return <input data-testid="time-select" readOnly />;
      }
    )
  };
});

vi.mock('@/lib/Common/Icon', () => ({
  default: () => null
}));

class ResizeObserverMock {
  observe() {}
  disconnect() {}
}

describe('standalone TimeSelect timezone wiring', () => {
  beforeEach(() => {
    setPreferredTimezone('America/Los_Angeles');
    datePickerProps.current = null;
    vi.stubGlobal('ResizeObserver', ResizeObserverMock);
  });

  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
  });

  it('displays an ISO instant in preferred wall time and emits UTC ISO', () => {
    const onChange = vi.fn();

    render(<TimeSelect value="2026-01-15T20:00:00.000Z" onChange={onChange} />);

    expect(datePickerProps.current?.selected).toBeInstanceOf(Date);
    expect({
      hours: datePickerProps.current?.selected?.getHours(),
      minutes: datePickerProps.current?.selected?.getMinutes()
    }).toEqual({ hours: 12, minutes: 0 });

    act(() => {
      datePickerProps.current?.onChange(new Date(2026, 0, 15, 15, 30));
    });

    expect(onChange).toHaveBeenCalledWith('2026-01-15T23:30:00.000Z');
  });

  it('preserves HH:mm values when ISO output is disabled', () => {
    const onChange = vi.fn();

    render(
      <TimeSelect value="08:00" onChange={onChange} isISOString={false} />
    );

    expect({
      hours: datePickerProps.current?.selected?.getHours(),
      minutes: datePickerProps.current?.selected?.getMinutes()
    }).toEqual({ hours: 8, minutes: 0 });

    act(() => {
      datePickerProps.current?.onChange(new Date(2026, 0, 15, 9, 15));
    });

    expect(onChange).toHaveBeenCalledWith('09:15');
  });
});
