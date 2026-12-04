// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import '@/i18n';

import CountyDisplayToggle from './CountyDisplayToggle';

afterEach(cleanup);

describe('CountyDisplayToggle', () => {
  it('renders Map View and List View with the active one pressed', () => {
    render(<CountyDisplayToggle value="list" onChange={() => undefined} />);

    const mapButton = screen.getByRole('button', { name: 'Map View' });
    const listButton = screen.getByRole('button', { name: 'List View' });

    expect(mapButton.getAttribute('aria-pressed')).toBe('false');
    expect(listButton.getAttribute('aria-pressed')).toBe('true');
  });

  it('calls onChange with the chosen mode', () => {
    const onChange = vi.fn();
    render(<CountyDisplayToggle value="list" onChange={onChange} />);

    fireEvent.click(screen.getByRole('button', { name: 'Map View' }));
    expect(onChange).toHaveBeenCalledWith('map');

    fireEvent.click(screen.getByRole('button', { name: 'List View' }));
    expect(onChange).toHaveBeenCalledWith('list');
  });
});
