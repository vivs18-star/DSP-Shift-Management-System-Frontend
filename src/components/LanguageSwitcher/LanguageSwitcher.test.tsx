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

import LanguageSwitcher from './index';

const setPreferredLanguage = vi.fn().mockResolvedValue(undefined);

vi.mock('@hooks/usePreferredLanguage', () => ({
  usePreferredLanguage: () => ({
    preferredLanguage: 'en',
    setPreferredLanguage,
    isUpdatingLanguage: false
  })
}));

afterEach(() => {
  cleanup();
  setPreferredLanguage.mockClear();
});

describe('LanguageSwitcher', () => {
  it('opens the language list from the current-language button', () => {
    render(<LanguageSwitcher compact />);

    fireEvent.click(screen.getByRole('button', { name: 'Select language' }));

    expect(screen.getByRole('menuitemradio', { name: 'English' })).toBeTruthy();
    expect(screen.getByRole('menuitemradio', { name: 'Español' })).toBeTruthy();
    expect(screen.getByRole('menuitemradio', { name: 'Русский' })).toBeTruthy();
  });

  it('renders the compact menu in a portal so header overflow cannot clip it', () => {
    render(<LanguageSwitcher compact />);

    fireEvent.click(screen.getByRole('button', { name: 'Select language' }));

    expect(document.body.contains(screen.getByRole('menu'))).toBe(true);
  });

  it('renders the desktop menu in a portal so header overflow cannot clip it', () => {
    render(<LanguageSwitcher />);

    fireEvent.click(screen.getByRole('button', { name: 'Select language' }));

    expect(document.body.contains(screen.getByRole('menu'))).toBe(true);
    expect(screen.getByRole('menuitemradio', { name: 'English' })).toBeTruthy();
  });

  it('requires confirmation before applying a new language', async () => {
    render(<LanguageSwitcher compact />);

    fireEvent.click(screen.getByRole('button', { name: 'Select language' }));
    fireEvent.click(screen.getByRole('menuitemradio', { name: 'Español' }));

    expect(setPreferredLanguage).not.toHaveBeenCalled();
    expect(
      screen.getByText(
        'Are you sure you want to change your language to Spanish?'
      )
    ).toBeTruthy();

    fireEvent.click(
      screen.getByRole('button', {
        name: 'Confirm'
      })
    );

    await waitFor(() => {
      expect(setPreferredLanguage).toHaveBeenCalledWith('es');
    });
  });

  it('does not apply a language change when the user denies confirmation', () => {
    render(<LanguageSwitcher compact />);

    fireEvent.click(screen.getByRole('button', { name: 'Select language' }));
    fireEvent.click(screen.getByRole('menuitemradio', { name: 'Español' }));
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));

    expect(setPreferredLanguage).not.toHaveBeenCalled();
  });

  it('applies Russian after confirmation', async () => {
    render(<LanguageSwitcher compact />);

    fireEvent.click(screen.getByRole('button', { name: 'Select language' }));
    fireEvent.click(screen.getByRole('menuitemradio', { name: 'Русский' }));

    expect(
      screen.getAllByText(
        'Are you sure you want to change your language to Russian?'
      )
    ).toHaveLength(1);
    expect(
      screen.queryByText('Вы уверены, что хотите сменить язык на Русский?')
    ).toBeNull();

    fireEvent.click(
      screen.getByRole('button', {
        name: 'Confirm'
      })
    );

    await waitFor(() => {
      expect(setPreferredLanguage).toHaveBeenCalledWith('ru');
    });
  });
});
