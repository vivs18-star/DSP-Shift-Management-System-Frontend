// @vitest-environment jsdom
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor
} from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import '@/i18n';

import AddressAutocompleteInput from './index';

const { suggest } = vi.hoisted(() => ({ suggest: vi.fn() }));

vi.mock('@api/repositories/addressAutocomplete', () => ({
  addressAutocompleteRepository: { suggest }
}));

const suggestion = {
  id: 'place-1',
  address: '123 Main Street, Queens, NY, USA',
  primary: '123 Main Street',
  secondary: 'Queens, NY, USA'
};

afterEach(() => {
  cleanup();
  suggest.mockReset();
});

describe('AddressAutocompleteInput', () => {
  it('offers debounced suggestions and applies the selected address', async () => {
    suggest.mockResolvedValue([suggestion]);
    const onChange = vi.fn();
    const { rerender } = render(
      <AddressAutocompleteInput label="Address" value="" onChange={onChange} />
    );

    const input = screen.getByRole('combobox');
    fireEvent.focus(input);
    fireEvent.change(input, { target: { value: '123 Main' } });
    expect(onChange).toHaveBeenCalledWith('123 Main');

    rerender(
      <AddressAutocompleteInput
        label="Address"
        value="123 Main"
        onChange={onChange}
      />
    );

    await waitFor(
      () => {
        expect(suggest).toHaveBeenCalledWith('123 Main');
      },
      { timeout: 1000 }
    );

    const option = await screen.findByRole('option');
    expect(option.textContent).toContain('123 Main Street');
    expect(option.textContent).toContain('Queens, NY, USA');

    fireEvent.keyDown(input, { key: 'ArrowDown' });
    fireEvent.keyDown(input, { key: 'Enter' });
    expect(onChange).toHaveBeenLastCalledWith(
      '123 Main Street, Queens, NY, USA'
    );
  });

  it('does not request suggestions for fewer than three characters', async () => {
    render(
      <AddressAutocompleteInput label="Address" value="12" onChange={vi.fn()} />
    );

    fireEvent.focus(screen.getByRole('combobox'));
    await new Promise((resolve) => setTimeout(resolve, 350));

    expect(suggest).not.toHaveBeenCalled();
    expect(screen.queryByRole('listbox')).toBeNull();
  });

  it('narrates how many more characters the search needs', () => {
    const { rerender } = render(
      <AddressAutocompleteInput label="Address" value="" onChange={vi.fn()} />
    );

    fireEvent.focus(screen.getByRole('combobox'));
    expect(
      screen.getByText('Type 3 more characters to see suggested addresses')
    ).toBeTruthy();

    rerender(
      <AddressAutocompleteInput label="Address" value="12" onChange={vi.fn()} />
    );
    expect(
      screen.getByText('Type 1 more character to see suggested addresses')
    ).toBeTruthy();
  });

  it('reports how many suggestions are available once results arrive', async () => {
    suggest.mockResolvedValue([suggestion]);
    render(
      <AddressAutocompleteInput
        label="Address"
        value="123 Main"
        onChange={vi.fn()}
      />
    );

    fireEvent.focus(screen.getByRole('combobox'));

    expect(
      await screen.findByText(
        '1 suggested address — use arrow keys, then Enter'
      )
    ).toBeTruthy();
  });

  it('keeps manual entry usable when the lookup fails', async () => {
    suggest.mockRejectedValue(new Error('502'));
    render(
      <AddressAutocompleteInput
        label="Address"
        value="123 Main"
        onChange={vi.fn()}
      />
    );

    fireEvent.focus(screen.getByRole('combobox'));

    expect(
      await screen.findByText(
        'Address suggestions are unavailable. You can still type the address.'
      )
    ).toBeTruthy();
    expect(screen.queryByRole('option')).toBeNull();
  });
});
