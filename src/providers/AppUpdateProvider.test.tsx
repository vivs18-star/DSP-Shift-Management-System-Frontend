// @vitest-environment jsdom
import { act, cleanup, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import {
  applyPendingAppUpdate,
  signalAppUpdateAvailable
} from '@/lib/cache/appUpdate';

import {
  APP_UPDATE_BANNER_HEIGHT_VAR,
  AppUpdateProvider
} from './AppUpdateProvider';

vi.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (key: string) => key })
}));

vi.mock('@lib/Common/Button', () => ({
  default: ({ title, onClick }: { title: string; onClick?: () => void }) => (
    <button type="button" onClick={onClick}>
      {title}
    </button>
  )
}));

vi.mock('@/lib/cache/appCacheBootstrap', () => ({
  applyReloadForNewVersion: vi.fn(async () => undefined)
}));

const rectSpy = vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect');

beforeEach(() => {
  rectSpy.mockReturnValue({
    height: 44,
    width: 800,
    top: 0,
    left: 0,
    right: 800,
    bottom: 44,
    x: 0,
    y: 0,
    toJSON: () => ({})
  } as DOMRect);
});

afterEach(async () => {
  cleanup();
  // Reset the module-level pending flag so tests stay independent.
  await applyPendingAppUpdate(async () => undefined);
  document.documentElement.style.removeProperty(APP_UPDATE_BANNER_HEIGHT_VAR);
});

describe('AppUpdateProvider', () => {
  it('reserves the banner height so the fixed app shell sits below it', () => {
    const { unmount } = render(
      <MemoryRouter>
        <AppUpdateProvider>
          <div>content</div>
        </AppUpdateProvider>
      </MemoryRouter>
    );

    expect(screen.queryByTestId('app-update-banner')).toBeNull();
    expect(
      document.documentElement.style.getPropertyValue(
        APP_UPDATE_BANNER_HEIGHT_VAR
      )
    ).toBe('');

    act(() => {
      signalAppUpdateAvailable();
    });

    expect(screen.getByTestId('app-update-banner')).toBeTruthy();
    expect(
      document.documentElement.style.getPropertyValue(
        APP_UPDATE_BANNER_HEIGHT_VAR
      )
    ).toBe('44px');

    unmount();
    expect(
      document.documentElement.style.getPropertyValue(
        APP_UPDATE_BANNER_HEIGHT_VAR
      )
    ).toBe('');
  });

  it('shows the banner and reserves its height with ?show-update-banner=1', () => {
    const { unmount } = render(
      <MemoryRouter initialEntries={['/dsp/my-clients?show-update-banner=1']}>
        <AppUpdateProvider>
          <div>content</div>
        </AppUpdateProvider>
      </MemoryRouter>
    );

    expect(screen.getByTestId('app-update-banner')).toBeTruthy();
    expect(screen.getByText('appUpdate.message')).toBeTruthy();
    expect(screen.getByText('appUpdate.reload')).toBeTruthy();
    expect(
      document.documentElement.style.getPropertyValue(
        APP_UPDATE_BANNER_HEIGHT_VAR
      )
    ).toBe('44px');

    unmount();
    expect(
      document.documentElement.style.getPropertyValue(
        APP_UPDATE_BANNER_HEIGHT_VAR
      )
    ).toBe('');
  });

  it('does not show the banner without the QA parameter or a pending update', () => {
    render(
      <MemoryRouter initialEntries={['/dsp/my-clients?show-update-banner=0']}>
        <AppUpdateProvider>
          <div>content</div>
        </AppUpdateProvider>
      </MemoryRouter>
    );

    expect(screen.queryByTestId('app-update-banner')).toBeNull();
  });
});
