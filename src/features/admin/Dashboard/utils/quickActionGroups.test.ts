import { AdminDashboardQuickActionGroupDTO } from '@api/types/dashboard.dto';
import { FlatSidebarMenuItem } from '@config/sidebarConfig';
import { ROUTES } from '@constant/routesPath';
import { describe, expect, it, vi } from 'vitest';

import {
  buildQuickActionDisplayGroups,
  quickActionCategoryToSectionKey
} from './quickActionGroups';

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

const LABELS: Record<string, string> = {
  reports: 'Reports',
  actionCenter: 'Actions',
  chat: 'Chat',
  announcements: 'announcements',
  supportTickets: 'Tech Support',
  releases: 'Releases',
  users: 'Users',
  groups: 'Groups'
};

const getLabel = (item: FlatSidebarMenuItem) =>
  LABELS[item.labelKey] ?? item.labelKey;

const item = (labelKey: string, path: string): FlatSidebarMenuItem => ({
  icon: 'home',
  labelKey,
  path,
  roles: ['ADMIN']
});

const items: FlatSidebarMenuItem[] = [
  item('supportTickets', ROUTES.ADMIN_SUPPORT_TICKETS.path),
  item('chat', ROUTES.ADMIN_CHAT.path),
  item('reports', ROUTES.ADMIN_REPORTS.path),
  item('announcements', ROUTES.ADMIN_ANNOUNCEMENTS.path),
  item('releases', ROUTES.ADMIN_RELEASE_UPDATES.path),
  item('actionCenter', ROUTES.ADMIN_ACTION_CENTER.path),
  item('users', ROUTES.ADMIN_ALL_USERS.path),
  item('groups', ROUTES.ADMIN_GROUPS.path)
];

const apiItem = (path: string, label: string, category: string) => ({
  path,
  label,
  category,
  rbacModule: 'X',
  categoryOrder: 0,
  order: 0,
  disabled: false
});

describe('quickActionCategoryToSectionKey', () => {
  it('maps API categories to sidebar section keys', () => {
    expect(quickActionCategoryToSectionKey('OVERVIEW')).toBe('overview');
    expect(quickActionCategoryToSectionKey('COMPLIANCE_TRAINING')).toBe(
      'complianceTraining'
    );
    expect(quickActionCategoryToSectionKey('AI')).toBe('ai');
    expect(quickActionCategoryToSectionKey('UNKNOWN_THING')).toBeNull();
  });
});

describe('buildQuickActionDisplayGroups', () => {
  it('renders API groups in API order with their labels and alphabetized tiles', () => {
    const apiGroups: AdminDashboardQuickActionGroupDTO[] = [
      {
        category: 'COMMUNICATION',
        label: 'Communication',
        categoryOrder: 4,
        items: [
          apiItem(ROUTES.ADMIN_SUPPORT_TICKETS.path, 'Tech Support', 'COMMUNICATION'),
          apiItem(ROUTES.ADMIN_CHAT.path, 'Chat', 'COMMUNICATION'),
          apiItem(ROUTES.ADMIN_ANNOUNCEMENTS.path, 'Announcements', 'COMMUNICATION'),
          apiItem(ROUTES.ADMIN_RELEASE_UPDATES.path, 'Releases', 'COMMUNICATION')
        ]
      },
      {
        category: 'OVERVIEW',
        label: 'Overview',
        categoryOrder: 0,
        items: [
          apiItem(ROUTES.ADMIN_REPORTS.path, 'Reports', 'OVERVIEW'),
          apiItem(ROUTES.ADMIN_ACTION_CENTER.path, 'Actions', 'OVERVIEW'),
          apiItem('/admin/not-a-local-route', 'Ghost', 'OVERVIEW')
        ]
      }
    ];

    const groups = buildQuickActionDisplayGroups(items, apiGroups, getLabel);

    expect(groups.map((group) => group.key)).toEqual([
      'COMMUNICATION',
      'OVERVIEW',
      'people'
    ]);
    expect(groups[0].label).toBe('Communication');
    expect(groups[0].sectionKey).toBe('communication');
    expect(groups[0].items.map(getLabel)).toEqual([
      'announcements',
      'Chat',
      'Releases',
      'Tech Support'
    ]);
    expect(groups[1].items.map(getLabel)).toEqual(['Actions', 'Reports']);
    // Local items the API did not list keep their sidebar section.
    expect(groups[2].label).toBeNull();
    expect(groups[2].items.map(getLabel)).toEqual(['Groups', 'Users']);
  });

  it('drops API groups that have no locally available tiles', () => {
    const groups = buildQuickActionDisplayGroups(
      [item('reports', ROUTES.ADMIN_REPORTS.path)],
      [
        {
          category: 'BILLING',
          label: 'Billing',
          categoryOrder: 7,
          items: [apiItem('/admin/billing-x', 'Billing', 'BILLING')]
        },
        {
          category: 'OVERVIEW',
          label: 'Overview',
          categoryOrder: 0,
          items: [apiItem(ROUTES.ADMIN_REPORTS.path, 'Reports', 'OVERVIEW')]
        }
      ],
      getLabel
    );

    expect(groups.map((group) => group.key)).toEqual(['OVERVIEW']);
  });

  it.each([undefined, null, []])(
    'falls back to local sidebar grouping when grouped data is %s',
    (apiGroups) => {
      const groups = buildQuickActionDisplayGroups(
        items,
        apiGroups as AdminDashboardQuickActionGroupDTO[] | null | undefined,
        getLabel
      );

      expect(groups.map((group) => group.sectionKey)).toEqual([
        'overview',
        'people',
        'communication'
      ]);
      expect(groups.every((group) => group.label === null)).toBe(true);
      expect(groups[0].items.map(getLabel)).toEqual(['Actions', 'Reports']);
      expect(groups[2].items.map(getLabel)).toEqual([
        'announcements',
        'Chat',
        'Releases',
        'Tech Support'
      ]);
    }
  );
});
