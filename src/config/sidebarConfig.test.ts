import { USER_ROLE } from '@api/types/user.dto';
import { ROUTES } from '@constant/routesPath';
import { describe, expect, it, vi } from 'vitest';

vi.mock('@api/types/user.dto', () => ({
  USER_ROLE: {
    ADMIN: 'ADMIN',
    SUPERADMIN: 'SUPERADMIN',
    CARE_COORDINATOR: 'CARE_COORDINATOR',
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

import {
  flattenSidebarMenuItems,
  getMenuItemByRole,
  groupFlatMenuItemsBySidebarSection,
  sidebarMenuItems,
  toSidebarNavEntries
} from './sidebarConfig';

describe('DSP sidebar navigation', () => {
  it('shows Main, Events, Current Shift, Training Hub, and My Tickets last before logout', () => {
    const items = getMenuItemByRole(USER_ROLE.DSP);

    expect(items.map((item) => item.path)).toEqual([
      ROUTES.DSP_MAIN.path,
      ROUTES.DSP_EVENTS.path,
      ROUTES.DSP_CURRENT_SHIFT.path,
      ROUTES.CAREGIVER_MESSAGES.path,
      ROUTES.CAREGIVER_ACTION_CENTER.path,
      ROUTES.DSP_FORMS.path,
      ROUTES.TRAINING_HUB.path,
      ROUTES.DSP_MY_TICKETS.path
    ]);
    expect(items.map((item) => item.labelKey)).toEqual([
      'main',
      'events',
      'currentShift',
      'chat',
      'actionCenter',
      'dspForms',
      'trainingHub',
      'mySupportTickets'
    ]);
    expect(items.every((item) => item.sectionKey == null)).toBe(true);
    expect(
      toSidebarNavEntries(items).some((entry) => entry.type === 'section')
    ).toBe(false);
  });
});

describe('AI Analytics sidebar entry (regression)', () => {
  it('is a top-level item in the ai section, not a nested childRoute', () => {
    const items = getMenuItemByRole(USER_ROLE.ADMIN, {
      AI_ANALYTICS: { canView: true }
    });

    const entry = items.find((item) => item.labelKey === 'aiAnalytics');
    expect(entry).toBeDefined();
    expect(entry?.sectionKey).toBe('ai');
    expect(entry?.path).toBe(ROUTES.ADMIN_AI_ANALYTICS.path);
    expect(entry?.rbacModule).toBe('AI_ANALYTICS');
    expect(entry?.children).toBeUndefined();

    // It must not also exist as a nested child of another menu — nav
    // building resolves entries by path/label and a nested duplicate
    // crashes startup with "Missing sidebar menu item: AI Analytics".
    const nestedCopies = items.flatMap((item) =>
      (item.children ?? []).filter((child) => child.labelKey === 'aiAnalytics')
    );
    expect(nestedCopies).toHaveLength(0);
    expect(
      sidebarMenuItems.filter((item) => item.labelKey === 'aiAnalytics')
    ).toHaveLength(1);
  });

  it('follows the backend auth rules: Admin/SuperAdmin with AI_ANALYTICS canView only', () => {
    const has = (items: { labelKey: string }[]) =>
      items.some((item) => item.labelKey === 'aiAnalytics');

    expect(
      has(getMenuItemByRole(USER_ROLE.ADMIN, { AI_ANALYTICS: { canView: true } }))
    ).toBe(true);
    expect(
      has(
        getMenuItemByRole(USER_ROLE.ADMIN, { AI_ANALYTICS: { canView: false } })
      )
    ).toBe(false);
    expect(
      has(getMenuItemByRole(USER_ROLE.ADMIN, { DASHBOARD: { canView: true } }))
    ).toBe(false);
    expect(has(getMenuItemByRole(USER_ROLE.SUPERADMIN))).toBe(true);
    expect(has(getMenuItemByRole(USER_ROLE.DSP))).toBe(false);
    expect(
      has(
        getMenuItemByRole(USER_ROLE.FAMILY, { AI_ANALYTICS: { canView: false } })
      )
    ).toBe(false);
  });

  it('is covered when building nav entries and flat grouped menus', () => {
    const items = getMenuItemByRole(USER_ROLE.SUPERADMIN);
    const navEntries = toSidebarNavEntries(items);
    expect(
      navEntries.some(
        (entry) =>
          entry.type === 'item' && entry.item.labelKey === 'aiAnalytics'
      )
    ).toBe(true);

    const flat = flattenSidebarMenuItems(items);
    expect(flat.some((item) => item.labelKey === 'aiAnalytics')).toBe(true);

    const groups = groupFlatMenuItemsBySidebarSection(flat);
    const aiGroup = groups.find((group) => group.sectionKey === 'ai');
    expect(aiGroup?.items.some((item) => item.labelKey === 'aiAnalytics')).toBe(
      true
    );
  });
});

describe('LLM Usage sidebar entry', () => {
  const allPermissions = {
    DASHBOARD: {
      canView: true,
      canCreate: true,
      canEdit: true,
      canDelete: true
    },
    AI_ANALYTICS: {
      canView: true,
      canCreate: true,
      canEdit: true,
      canDelete: true
    },
    AI_ASSIST: {
      canView: true,
      canCreate: true,
      canEdit: true,
      canDelete: true
    }
  };

  it('appears for SuperAdmin in the ai section directly after AI Analytics', () => {
    const items = getMenuItemByRole(USER_ROLE.SUPERADMIN);
    const aiItems = items.filter((item) => item.sectionKey === 'ai');
    const analyticsIndex = aiItems.findIndex(
      (item) => item.labelKey === 'aiAnalytics'
    );
    const llmIndex = aiItems.findIndex((item) => item.labelKey === 'llmUsage');

    expect(analyticsIndex).toBeGreaterThanOrEqual(0);
    expect(llmIndex).toBe(analyticsIndex + 1);
    expect(aiItems[llmIndex]?.path).toBe(ROUTES.ADMIN_LLM_USAGE.path);
    expect(aiItems[llmIndex]?.rbacModule).toBeUndefined();
  });

  it('is hidden from Admin even with full permissions', () => {
    const items = getMenuItemByRole(USER_ROLE.ADMIN, allPermissions);
    expect(items.some((item) => item.labelKey === 'llmUsage')).toBe(false);
  });
});

describe('AI Audit sidebar entry', () => {
  it('appears for Admin with AI_ASSIST view access in the ai section', () => {
    const items = getMenuItemByRole(USER_ROLE.ADMIN, {
      AI_ASSIST: { canView: true }
    });
    const entry = items.find((item) => item.labelKey === 'aiAudit');

    expect(entry).toBeDefined();
    expect(entry?.sectionKey).toBe('ai');
    expect(entry?.path).toBe(ROUTES.ADMIN_AI_AUDIT.path);
    expect(entry?.rbacModule).toBe('AI_ASSIST');
    expect(entry?.activePaths).toContain(
      ROUTES.ADMIN_AI_AUDIT_RUN_DETAIL.path
    );
  });

  it('is hidden from Admin without AI_ASSIST view access', () => {
    const items = getMenuItemByRole(USER_ROLE.ADMIN, {
      AI_ASSIST: { canView: false }
    });
    expect(items.some((item) => item.labelKey === 'aiAudit')).toBe(false);
  });

  it('appears for SuperAdmin and never for DSP', () => {
    expect(
      getMenuItemByRole(USER_ROLE.SUPERADMIN).some(
        (item) => item.labelKey === 'aiAudit'
      )
    ).toBe(true);
    expect(
      getMenuItemByRole(USER_ROLE.DSP).some(
        (item) => item.labelKey === 'aiAudit'
      )
    ).toBe(false);
  });
});

describe('Review Queue sidebar entry', () => {
  const allPermissions = {
    DASHBOARD: { canView: true },
    WORKFLOWS: { canView: true },
    AI_ASSIST: { canView: true }
  };

  it.each([USER_ROLE.ADMIN, USER_ROLE.SUPERADMIN])(
    'shows the queue to %s in the records section',
    (role) => {
      const entry = getMenuItemByRole(role, allPermissions).find(
        (item) => item.labelKey === 'reviewQueue'
      );
      expect(entry?.path).toBe(ROUTES.REVIEW_QUEUE.path);
      expect(entry?.sectionKey).toBe('records');
      expect(entry?.activePaths).toEqual([ROUTES.REVIEW_QUEUE_DETAIL.path]);
    }
  );

  it('shows the queue to care coordinators', () => {
    const items = getMenuItemByRole(USER_ROLE.CARE_COORDINATOR, {});
    expect(items.some((item) => item.labelKey === 'reviewQueue')).toBe(true);
  });

  it('hides the queue from DSP, family and custom roles', () => {
    for (const role of [
      USER_ROLE.DSP,
      USER_ROLE.FAMILY,
      USER_ROLE.RESPONSIBLE_PARTY,
      'CUSTOM_ADMIN_ROLE'
    ]) {
      expect(
        getMenuItemByRole(role, allPermissions).some(
          (item) => item.labelKey === 'reviewQueue'
        ),
        role
      ).toBe(false);
    }
  });
});

describe('My Applications sidebar entry', () => {
  it('sits in the settings section and follows the SETTINGS module permission', () => {
    const withSettings = getMenuItemByRole(USER_ROLE.ADMIN, {
      SETTINGS: { canView: true }
    });
    const entry = withSettings.find(
      (item) => item.labelKey === 'developerApplications'
    );
    expect(entry?.sectionKey).toBe('settings');
    expect(entry?.path).toBe(ROUTES.ADMIN_DEVELOPER_APPLICATIONS.path);
    expect(entry?.activePaths).toEqual([
      ROUTES.ADMIN_DEVELOPER_APPLICATION_DETAIL.path
    ]);

    const withoutSettings = getMenuItemByRole(USER_ROLE.ADMIN, {
      DASHBOARD: { canView: true }
    });
    expect(
      withoutSettings.some((item) => item.labelKey === 'developerApplications')
    ).toBe(false);
  });

  it('is hidden from DSPs', () => {
    expect(
      getMenuItemByRole(USER_ROLE.DSP).some(
        (item) => item.labelKey === 'developerApplications'
      )
    ).toBe(false);
  });
});

describe('admin sidebar groups', () => {
  it('orders admin routes into named sections and keeps Roles & Permissions for superadmin', () => {
    const items = getMenuItemByRole(USER_ROLE.ADMIN);
    const superadminItems = getMenuItemByRole(USER_ROLE.SUPERADMIN);

    expect(items.map((item) => `${item.sectionKey}:${item.labelKey}`)).toEqual([
      'overview:dashboard',
      'overview:reports',
      'overview:actionCenter',
      'people:dspManagement',
      'people:dspMatch',
      'people:clientManagement',
      'people:careCoordinators',
      'people:users',
      'people:responsibleParties',
      'people:groups',
      'scheduling:blackoutTimes',
      'scheduling:events',
      'complianceTraining:certificationsLicenses',
      'complianceTraining:continuingEducation',
      'complianceTraining:trainingHub',
      'communication:chat',
      'communication:announcements',
      'communication:releases',
      'communication:supportTickets',
      'records:forms',
      'records:shifts',
      'records:files',
      'records:documentReview',
      'records:workflows',
      'records:reviewQueue',
      'ai:aiAnalytics',
      'ai:aiAssist',
      'ai:summarizeClientNotes',
      'ai:aiAudit',
      'billing:billing',
      'billing:integrations',
      'settings:systemSettings',
      'settings:developerApplications',
      'settings:emailAlertSystem',
      'settings:auditLogs'
    ]);

    expect(
      superadminItems.map((item) => `${item.sectionKey}:${item.labelKey}`)
    ).toEqual(
      items
        .map((item) => `${item.sectionKey}:${item.labelKey}`)
        .flatMap((key) => {
          if (key === 'records:forms') return ['records:formBuilder'];
          if (key === 'ai:aiAnalytics') {
            return ['ai:aiAnalytics', 'ai:llmUsage'];
          }
          if (key === 'settings:systemSettings') {
            return ['settings:systemSettings', 'settings:rolesPermissions'];
          }
          return [key];
        })
    );

    const sections = toSidebarNavEntries(items).flatMap((entry) =>
      entry.type === 'section' ? [entry.sectionKey] : []
    );
    expect(sections).toEqual([
      'overview',
      'people',
      'scheduling',
      'complianceTraining',
      'communication',
      'records',
      'ai',
      'billing',
      'settings'
    ]);
  });

  it('groups quick actions by sidebar section and alphabetizes within each bucket', () => {
    const flat = flattenSidebarMenuItems(
      getMenuItemByRole(USER_ROLE.ADMIN)
    ).filter((item) => item.labelKey !== 'dashboard');

    const groups = groupFlatMenuItemsBySidebarSection(flat);

    expect(groups.map((group) => group.sectionKey)).toEqual([
      'overview',
      'people',
      'scheduling',
      'complianceTraining',
      'communication',
      'records',
      'ai',
      'billing',
      'settings'
    ]);

    const peopleLabels = groups
      .find((group) => group.sectionKey === 'people')
      ?.items.map((item) => item.labelKey);
    expect(peopleLabels).toEqual([
      'careCoordinators',
      'clientManagement',
      'dspManagement',
      'dspMatch',
      'groups',
      'responsibleParties',
      'users'
    ]);

    const groupedPaths = new Set(
      groups.flatMap((group) => group.items.map((item) => item.path))
    );
    expect(groupedPaths.size).toBe(flat.length);
    expect(groupedPaths.has(ROUTES.ADMIN_CAREGIVER_MANAGEMENT.path)).toBe(true);
    expect(groupedPaths.has(ROUTES.ADMIN_CLIENT_MANAGEMENT.path)).toBe(true);
  });
});
