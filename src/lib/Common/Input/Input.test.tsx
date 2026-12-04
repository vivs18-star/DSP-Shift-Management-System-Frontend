// @vitest-environment jsdom
import { useState } from 'react';

import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

vi.mock('@/lib/Common/Icon', () => ({
  Icon: ({ name }: { name: string }) => <span data-testid={`icon-${name}`} />
}));

import InputField from './index';

const SearchHarness = ({ onClear }: { onClear?: () => void }) => {
  const [query, setQuery] = useState('');
  return (
    <>
      <InputField
        type="Search"
        placeholder="Search"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        onClear={onClear}
      />
      <div data-testid="query">{query}</div>
    </>
  );
};

afterEach(cleanup);

describe('InputField search clear button', () => {
  it('empties the input and the caller state on click', () => {
    const onClear = vi.fn();
    render(<SearchHarness onClear={onClear} />);

    const input = screen.getByPlaceholderText('Search') as HTMLInputElement;
    fireEvent.change(input, { target: { value: 'zzqqxx' } });
    expect(screen.getByTestId('query').textContent).toBe('zzqqxx');

    fireEvent.click(screen.getByLabelText('Clear search'));

    expect(input.value).toBe('');
    expect(screen.getByTestId('query').textContent).toBe('');
    expect(onClear).toHaveBeenCalledTimes(1);
    expect(screen.queryByLabelText('Clear search')).toBeNull();
  });
});
