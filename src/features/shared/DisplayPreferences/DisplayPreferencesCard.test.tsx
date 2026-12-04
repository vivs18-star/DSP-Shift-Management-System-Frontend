// @vitest-environment jsdom
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import esProfile from '@/locales/es/profile.json';

import DisplayPreferencesCard from './DisplayPreferencesCard';

const { showToast, updatePreferences } = vi.hoisted(() => ({
  showToast: vi.fn(),
  updatePreferences: vi.fn()
}));

const translations: Record<string, string> = {
  'display.timezones.eastern': esProfile.display.timezones.eastern,
  'display.timezones.central': esProfile.display.timezones.central,
  'display.timezones.mountain': esProfile.display.timezones.mountain,
  'display.timezones.mountainArizona':
    esProfile.display.timezones.mountainArizona,
  'display.timezones.pacific': esProfile.display.timezones.pacific,
  'display.timezones.alaska': esProfile.display.timezones.alaska,
  'display.timezones.hawaiiAleutian':
    esProfile.display.timezones.hawaiiAleutian
};

vi.mock('react-i18next', async (importOriginal) => {
  const original = await importOriginal<typeof import('react-i18next')>();
  return {
    ...original,
    useTranslation: () => ({
      t: (key: string) => translations[key] ?? key
    })
  };
});

vi.mock('@/providers/DisplayPreferencesProvider', () => ({
  useDisplayPreferences: () => ({
    preferredTimezone: 'Asia/Kolkata',
    uiScaleDesktop: 125,
    uiScaleMobile: 110,
    activeScale: 125,
    isMobileDevice: false,
    updatePreferences
  })
}));

vi.mock('@/helper', () => ({
  showToast
}));

vi.mock('@/helper/preferredTimezone', async (importOriginal) => {
  const original =
    await importOriginal<typeof import('@/helper/preferredTimezone')>();
  return {
    ...original,
    guessBrowserTimezone: () => 'America/Chicago'
  };
});

afterEach(cleanup);

beforeEach(() => {
  updatePreferences.mockReset().mockResolvedValue(undefined);
  showToast.mockReset();
});

describe('DisplayPreferencesCard', () => {
  it('shows both scales and marks the active device', () => {
    render(<DisplayPreferencesCard />);

    expect(screen.getByText('display.cardTitle')).toBeTruthy();
    expect(
      screen.getByRole('radiogroup', {
        name: 'display.desktop display.activeOnThisDevice'
      })
    ).toBeTruthy();
    expect(
      screen.getByRole('radio', {
        name: 'display.desktop 125% display.scaleLabels.large'
      }).getAttribute('aria-checked')
    ).toBe('true');
    expect(screen.getByText('display.previewText')).toBeTruthy();
  });

  it('saves a mobile scale immediately', async () => {
    const user = userEvent.setup();
    render(<DisplayPreferencesCard />);

    await user.click(
      screen.getByRole('radio', {
        name: 'display.mobile 150% display.scaleLabels.extraLarge'
      })
    );

    await waitFor(() => {
      expect(updatePreferences).toHaveBeenCalledWith({ uiScaleMobile: 150 });
      expect(showToast).toHaveBeenCalledWith('display.saved', 'SUCCESS');
    });
  });

  it('blocks every preference control while a save is pending', async () => {
    let resolveSave: (() => void) | undefined;
    updatePreferences.mockImplementationOnce(
      () =>
        new Promise<void>((resolve) => {
          resolveSave = resolve;
        })
    );
    const user = userEvent.setup();
    render(<DisplayPreferencesCard />);

    await user.click(
      screen.getByRole('radio', {
        name: 'display.mobile 150% display.scaleLabels.extraLarge'
      })
    );

    await waitFor(() => {
      expect(
        screen.getByRole('radio', {
          name: 'display.desktop 100% display.scaleLabels.default'
        }) as HTMLButtonElement
      ).toHaveProperty('disabled', true);
      expect(
        screen.getByRole('combobox', {
          name: 'display.timezoneTitle'
        }) as HTMLSelectElement
      ).toHaveProperty('disabled', true);
      expect(
        screen.getByRole('button', {
          name: 'display.detectDevice'
        }) as HTMLButtonElement
      ).toHaveProperty('disabled', true);
    });

    await user.click(
      screen.getByRole('radio', {
        name: 'display.desktop 100% display.scaleLabels.default'
      })
    );
    expect(updatePreferences).toHaveBeenCalledTimes(1);

    resolveSave?.();

    await waitFor(() => {
      expect(
        screen.getByRole('combobox', {
          name: 'display.timezoneTitle'
        }) as HTMLSelectElement
      ).toHaveProperty('disabled', false);
    });
  });

  it('uses translated display names for curated timezones', () => {
    render(<DisplayPreferencesCard />);

    expect(
      screen.getByRole('option', { name: /Hora del Pacífico/ })
    ).toBeTruthy();
    expect(
      screen.queryByRole('option', { name: /Pacific Time/ })
    ).toBeNull();
  });

  it('keeps a non-curated timezone and can detect the device timezone', async () => {
    const user = userEvent.setup();
    render(<DisplayPreferencesCard />);

    const timezoneSelect = screen.getByRole('combobox', {
      name: 'display.timezoneTitle'
    }) as HTMLSelectElement;
    expect(timezoneSelect.value).toBe('Asia/Kolkata');
    expect(
      screen.getByRole('option', { name: /Asia\/Kolkata/ })
    ).toBeTruthy();

    await user.click(
      screen.getByRole('button', { name: 'display.detectDevice' })
    );

    await waitFor(() => {
      expect(updatePreferences).toHaveBeenCalledWith({
        preferredTimezone: 'America/Chicago'
      });
      expect(timezoneSelect.value).toBe('America/Chicago');
    });
  });
});
