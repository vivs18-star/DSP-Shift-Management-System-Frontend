// @vitest-environment jsdom
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor
} from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import {
  DisplayPreferencesProvider,
  useDisplayPreferences
} from './DisplayPreferencesProvider';

const getProfile = vi.fn();
const updatePreferences = vi.fn();
const completeWelcome = vi.fn();
const authUser = { id: 'user-1', preferredLanguage: 'en' as const };
let mobileLayout = false;
let welcomeCompleted = false;

vi.mock('@api/user', () => ({
  useGetMyProfile: () => getProfile(),
  useUpdateMyDisplayPreferences: () => ({
    mutateAsync: updatePreferences
  }),
  useCompleteWelcomePreferences: () => ({
    mutateAsync: completeWelcome
  })
}));

vi.mock('@redux/hooks', () => ({
  useAppSelector: () => authUser
}));

vi.mock('@redux/ducks/user', () => ({
  currentUser: vi.fn()
}));

vi.mock('@hooks/useResponsiveLayout', () => ({
  useResponsiveLayout: () => ({ isMobileLayout: mobileLayout })
}));

vi.mock('@/features/shared/WelcomePreferences/WelcomeToUnityModal', () => ({
  default: ({
    isOpen,
    onConfirm
  }: {
    isOpen: boolean;
    onConfirm: (payload: {
      preferredLanguage: 'en';
      scale: 125;
    }) => Promise<void>;
  }) =>
    isOpen ? (
      <button
        type="button"
        onClick={() => void onConfirm({ preferredLanguage: 'en', scale: 125 })}
      >
        complete welcome
      </button>
    ) : null
}));

function ContextProbe() {
  const preferences = useDisplayPreferences();
  return (
    <output>
      {preferences.activeScale ?? 'unset'}:
      {preferences.isMobileDevice ? 'mobile' : 'desktop'}:
      {preferences.preferredTimezone}
    </output>
  );
}

afterEach(cleanup);

beforeEach(() => {
  mobileLayout = false;
  welcomeCompleted = false;
  updatePreferences.mockReset().mockResolvedValue({});
  completeWelcome.mockReset().mockImplementation(async () => {
    welcomeCompleted = true;
    return {
      data: {
        preferredLanguage: 'en',
        uiScaleDesktop: 125,
        uiScaleMobile: null,
        welcomePreferencesCompletedAt: '2026-08-21T00:00:00.000Z'
      }
    };
  });
  getProfile.mockReset().mockImplementation(() => ({
    data: {
      preferredTimezone: welcomeCompleted ? 'Asia/Calcutta' : null,
      uiScaleDesktop: welcomeCompleted ? 125 : null,
      uiScaleMobile: null,
      welcomePreferencesCompletedAt: welcomeCompleted
        ? '2026-08-21T00:00:00.000Z'
        : null
    }
  }));
  document.documentElement.style.zoom = '';
});

describe('DisplayPreferencesProvider', () => {
  it('shows the welcome gate until preferences are completed', async () => {
    render(
      <DisplayPreferencesProvider>
        <ContextProbe />
      </DisplayPreferencesProvider>
    );

    expect(
      screen.getByRole('button', { name: 'complete welcome' })
    ).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: 'complete welcome' }));

    await waitFor(() => {
      expect(completeWelcome).toHaveBeenCalledWith({
        preferredLanguage: 'en',
        uiScaleDesktop: 125
      });
      expect(document.documentElement.style.zoom).toBe('1.25');
      expect(
        screen.queryByRole('button', { name: 'complete welcome' })
      ).toBeNull();
      expect(screen.getByText(/125:desktop:/)).toBeTruthy();
    });
  });

  it('does not show the welcome gate after completion', async () => {
    welcomeCompleted = true;
    mobileLayout = true;
    getProfile.mockImplementation(() => ({
      data: {
        preferredTimezone: 'America/Chicago',
        uiScaleDesktop: 110,
        uiScaleMobile: 150,
        welcomePreferencesCompletedAt: '2026-08-21T00:00:00.000Z'
      }
    }));

    render(
      <DisplayPreferencesProvider>
        <ContextProbe />
      </DisplayPreferencesProvider>
    );

    await waitFor(() => {
      expect(screen.getByText(/150:mobile:America\/Chicago/)).toBeTruthy();
      expect(document.documentElement.style.zoom).toBe('1.5');
    });
    expect(
      screen.queryByRole('button', { name: 'complete welcome' })
    ).toBeNull();
  });
});
