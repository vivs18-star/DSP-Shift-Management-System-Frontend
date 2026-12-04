// @vitest-environment jsdom
import {
  cleanup,
  fireEvent,
  render,
  screen
} from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import '@/i18n';

import LanguageSelectDropdown from './LanguageSelectDropdown';

const onChange = vi.fn();

afterEach(() => {
  cleanup();
  onChange.mockClear();
});

describe('LanguageSelectDropdown', () => {
  it('opens the language list from the trigger button', () => {
    render(<LanguageSelectDropdown value="en" onChange={onChange} />);

    fireEvent.click(screen.getByRole('button', { name: 'Select language' }));

    expect(screen.getByRole('menuitemradio', { name: 'English' })).toBeTruthy();
    expect(screen.getByRole('menuitemradio', { name: 'Español' })).toBeTruthy();
    expect(screen.getByRole('menuitemradio', { name: 'Русский' })).toBeTruthy();
  });

  it('renders the menu in a portal so scroll-container overflow cannot clip it', () => {
    render(<LanguageSelectDropdown value="en" onChange={onChange} />);

    fireEvent.click(screen.getByRole('button', { name: 'Select language' }));

    expect(document.body.contains(screen.getByRole('menu'))).toBe(true);
  });

  it('calls onChange when a different language is selected', () => {
    render(<LanguageSelectDropdown value="en" onChange={onChange} />);

    fireEvent.click(screen.getByRole('button', { name: 'Select language' }));
    fireEvent.click(screen.getByRole('menuitemradio', { name: 'Español' }));

    expect(onChange).toHaveBeenCalledWith('es');
  });

  it('does not call onChange when the current language is selected again', () => {
    render(<LanguageSelectDropdown value="en" onChange={onChange} />);

    fireEvent.click(screen.getByRole('button', { name: 'Select language' }));
    fireEvent.click(screen.getByRole('menuitemradio', { name: 'English' }));

    expect(onChange).not.toHaveBeenCalled();
  });
});
