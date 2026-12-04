// @vitest-environment jsdom
import { cleanup, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';

import '@/i18n';

const role = vi.hoisted(() => ({ slug: 'ADMIN' }));

vi.mock('@redux/ducks/user', () => ({
  currentUser: (state: { user: { role: { slug: string } | null } }) =>
    state.user
}));

vi.mock('@redux/hooks', () => ({
  useAppSelector: (selector: (state: unknown) => unknown) =>
    selector({
      user: { role: { slug: role.slug } }
    })
}));

vi.mock('@components/NotificationWhitelistReminderBanner', () => ({
  default: () => null
}));

vi.mock('./CareAvailabilitySettingsTab', () => ({ default: () => null }));
vi.mock('./CarePlanCategoriesTab', () => ({ default: () => null }));
vi.mock('./CarePlanOptionsTab', () => ({ default: () => null }));
vi.mock('./CarePlanRenewalTab', () => ({ default: () => null }));
vi.mock('./ClientFileTypesTab', () => ({ default: () => null }));
vi.mock('./CompletedShiftsLockTimerTab', () => ({ default: () => null }));
vi.mock('./ConfigListTab', () => ({ default: () => null }));
vi.mock('./DspViewEditorTab', () => ({ default: () => null }));
vi.mock('./EmergencyPlansTab', () => ({ default: () => null }));
vi.mock('./ExpirationAlertsTab', () => ({ default: () => null }));
vi.mock('./FamilyPortalTab', () => ({ default: () => null }));
vi.mock('./FormFoldersTab', () => ({ default: () => null }));
vi.mock('./HoursPoolsTab', () => ({ default: () => null }));
vi.mock('./NotificationEmailsTab', () => ({ default: () => null }));
vi.mock('./NotificationsTab', () => ({ default: () => null }));
vi.mock('./OrganizationRulesTab', () => ({ default: () => null }));
vi.mock('./RemindersTab', () => ({ default: () => null }));
vi.mock('./TagsTab', () => ({ default: () => null }));

import ConfigListManager from './ConfigListManager';

const renderSettings = (path = '/admin/settings') =>
  render(
    <MemoryRouter initialEntries={[path]}>
      <ConfigListManager />
    </MemoryRouter>
  );

const chipLabels = () => {
  const lists = screen.getAllByRole('tablist');
  return within(lists[1])
    .getAllByRole('tab')
    .map((tab) => tab.textContent);
};

const heading = () => screen.getByRole('heading', { level: 3 }).textContent;

describe('ConfigListManager groups', () => {
  afterEach(() => {
    cleanup();
    role.slug = 'ADMIN';
  });

  it('shows four groups, alphabetical chips, and the current setting as the title', () => {
    renderSettings();

    expect(
      screen
        .getByRole('tab', { name: 'People 5' })
        .getAttribute('aria-selected')
    ).toBe('true');
    expect(screen.getByRole('tab', { name: 'Care 8' })).toBeTruthy();
    expect(screen.getByRole('tab', { name: 'Records 3' })).toBeTruthy();
    expect(screen.getByRole('tab', { name: 'Operations 6' })).toBeTruthy();
    expect(chipLabels()).toEqual([
      'CC Types',
      'Client Statuses',
      'DSP Statuses',
      'DSP Types',
      'Schools'
    ]);
    expect(heading()).toBe('CC Types');
  });

  it('remembers the last chip in each group', async () => {
    const user = userEvent.setup();
    renderSettings();

    await user.click(screen.getByRole('tab', { name: 'Schools' }));
    expect(heading()).toBe('Schools');

    await user.click(screen.getByRole('tab', { name: 'Care 8' }));
    expect(heading()).toBe('Attendant Care Supports Items');
    expect(chipLabels()?.[0]).toBe('Attendant Care Supports Items');

    await user.click(screen.getByRole('tab', { name: 'Hours Pools' }));
    expect(heading()).toBe('Hours Pools');

    await user.click(screen.getByRole('tab', { name: 'People 5' }));
    expect(heading()).toBe('Schools');

    await user.click(screen.getByRole('tab', { name: 'Care 8' }));
    expect(heading()).toBe('Hours Pools');
  });

  it('opens the setting named in the tab query', () => {
    renderSettings('/admin/settings?tab=TAG');
    expect(
      screen
        .getByRole('tab', { name: 'Records 3' })
        .getAttribute('aria-selected')
    ).toBe('true');
    expect(heading()).toBe('Tags');
  });

  it('filters chips by setting name and opens the match', async () => {
    const user = userEvent.setup();
    renderSettings();

    await user.type(
      screen.getByRole('searchbox', { name: 'Search the settings' }),
      'dsp'
    );
    expect(chipLabels()).toEqual([
      'DSP Statuses',
      'DSP Types',
      'DSP View Editor'
    ]);

    await user.type(
      screen.getByRole('searchbox', { name: 'Search the settings' }),
      ' view'
    );
    expect(chipLabels()).toEqual(['DSP View Editor']);

    await user.click(screen.getByRole('tab', { name: 'DSP View Editor' }));
    expect(heading()).toBe('DSP View Editor');
    expect(
      screen
        .getByRole('tab', { name: 'Operations 6' })
        .getAttribute('aria-selected')
    ).toBe('true');
    expect(chipLabels()).toContain('Organization Rules');
  });

  it('does not match words that appear only in a setting description', async () => {
    const user = userEvent.setup();
    renderSettings();

    await user.type(
      screen.getByRole('searchbox', { name: 'Search the settings' }),
      'classifications'
    );
    expect(screen.getByText('No settings match that name.')).toBeTruthy();
  });

  it('counts Notification Emails only for a SuperAdmin', () => {
    role.slug = 'SUPERADMIN';
    renderSettings();
    expect(screen.getByRole('tab', { name: 'Operations 7' })).toBeTruthy();
  });
});
