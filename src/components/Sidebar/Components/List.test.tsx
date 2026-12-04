// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';

vi.mock('@api/types/user.dto', () => ({
  USER_ROLE: {
    ADMIN: 'ADMIN',
    SUPERADMIN: 'SUPERADMIN',
    DSP: 'DSP',
    FAMILY: 'FAMILY',
    RESPONSIBLE_PARTY: 'RESPONSIBLE_PARTY'
  },
  SYSTEM_ROLE_SLUGS: [],
  effectiveAdminPortalRoleSlug: (role: string) => role,
  isFamilyPortalRole: (slug?: string | null) =>
    slug === 'FAMILY' || slug === 'RESPONSIBLE_PARTY'
}));

vi.mock('@constant/routesPath', () => ({
  ROUTES: new Proxy(
    {},
    {
      get: (_, routeName) => ({ path: `/${String(routeName)}` })
    }
  )
}));

vi.mock('react-i18next', () => ({
  useTranslation: () => ({
    t: (key: string, options?: { defaultValue?: string }) =>
      options?.defaultValue ?? key
  })
}));

vi.mock('@lib/Common/Icon', () => ({
  default: ({ name }: { name: string }) => <span data-testid={`icon-${name}`} />
}));

vi.mock('@lib/Common/Modal', () => ({
  default: () => null
}));

vi.mock('@features/admin/ActionCenter/components/ChatUnreadBadge', () => ({
  default: () => null
}));

vi.mock('@features/Authentication/utils', () => ({
  handleLogout: vi.fn()
}));

vi.mock('@hooks/useResponsiveLayout', () => ({
  useResponsiveLayout: () => ({ isDrawerSidebar: false })
}));

vi.mock('@hooks/useUnreadChatCount', () => ({
  useUnreadChatCount: () => 0
}));

import SidebarList from './List';

import type { SidebarMenuItem } from '@config/sidebarConfig';

afterEach(cleanup);

const AI_ANALYTICS_PATH = '/admin/ai-analytics';

const menuItems: SidebarMenuItem[] = [
  {
    icon: 'home',
    labelKey: 'dashboard',
    sectionKey: 'overview',
    path: '/admin/dashboard',
    roles: ['ADMIN']
  },
  {
    icon: 'chartline',
    labelKey: 'aiAnalytics',
    sectionKey: 'ai',
    path: AI_ANALYTICS_PATH,
    roles: ['ADMIN'],
    rbacModule: 'AI_ANALYTICS'
  },
  {
    icon: 'report',
    labelKey: 'records',
    sectionKey: 'records',
    roles: ['ADMIN'],
    children: [
      {
        icon: 'report',
        labelKey: 'forms',
        path: '/admin/forms',
        roles: ['ADMIN']
      },
      {
        icon: 'report',
        labelKey: 'shifts',
        path: '/admin/shifts',
        roles: ['ADMIN']
      }
    ]
  }
];

const renderList = (pathname: string, isSidebarOpen = true) =>
  render(
    <MemoryRouter initialEntries={[pathname]}>
      <SidebarList
        menuItems={menuItems}
        isSidebarOpen={isSidebarOpen}
        toggleSidebar={vi.fn()}
      />
    </MemoryRouter>
  );

describe('SidebarList navigation accessibility (regression)', () => {
  it('wraps the menu in a labelled navigation landmark', () => {
    renderList('/admin/dashboard');
    expect(
      screen.getByRole('navigation', { name: 'Main navigation' })
    ).toBeTruthy();
  });

  it('marks only the AI Analytics link as the current page on its route', () => {
    renderList(AI_ANALYTICS_PATH);
    const analytics = screen.getByRole('link', { name: 'aiAnalytics' });
    expect(analytics.getAttribute('href')).toBe(AI_ANALYTICS_PATH);
    expect(analytics.getAttribute('aria-current')).toBe('page');

    const dashboard = screen.getByRole('link', { name: 'dashboard' });
    expect(dashboard.getAttribute('aria-current')).toBeNull();
  });

  it('does not mark AI Analytics current on other routes', () => {
    renderList('/admin/dashboard');
    const analytics = screen.getByRole('link', { name: 'aiAnalytics' });
    expect(analytics.getAttribute('aria-current')).toBeNull();
  });

  it('keeps an accessible name on icon-only links when collapsed', () => {
    renderList(AI_ANALYTICS_PATH, false);
    const analytics = screen.getByRole('link', { name: 'aiAnalytics' });
    expect(analytics.getAttribute('aria-current')).toBe('page');
    expect(analytics.getAttribute('title')).toBe('aiAnalytics');
    expect(screen.getByRole('button', { name: 'logout' })).toBeTruthy();
  });

  it('exposes submenu state and closes it with Escape', () => {
    renderList('/admin/forms');
    const toggle = screen.getByRole('button', { name: 'records' });
    expect(toggle.getAttribute('aria-expanded')).toBe('false');
    expect(toggle.getAttribute('aria-haspopup')).toBeNull();

    fireEvent.click(toggle);
    expect(toggle.getAttribute('aria-expanded')).toBe('true');
    const submenuId = toggle.getAttribute('aria-controls');
    expect(submenuId).toBeTruthy();
    const submenu = document.getElementById(submenuId as string);
    expect(submenu).toBeTruthy();
    expect(submenu?.getAttribute('role')).toBeNull();

    const forms = screen.getByRole('link', { name: 'forms' });
    expect(forms.getAttribute('aria-current')).toBe('page');
    expect(
      screen.getByRole('link', { name: 'shifts' }).getAttribute('aria-current')
    ).toBeNull();

    fireEvent.keyDown(toggle, { key: 'Escape' });
    expect(toggle.getAttribute('aria-expanded')).toBe('false');
    expect(screen.queryByRole('link', { name: 'forms' })).toBeNull();
  });

  it('renders logout as a keyboard-operable button', () => {
    renderList('/admin/dashboard');
    const logout = screen.getByRole('button', { name: 'logout' });
    expect(logout.tagName).toBe('BUTTON');
  });
});
