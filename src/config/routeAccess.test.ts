import { USER_ROLE } from '@api/types/user.dto';
import { NOTIFICATION_EVENTS } from '@constant/index';
import { ROUTES } from '@constant/routesPath';
import {
  getBlackoutTimesFallbackPath,
  getNotificationClickPath
} from '@helper/notificationClickPath';
import { beforeAll, describe, expect, it, vi } from 'vitest';

import {
  getDefaultRouteForUser,
  isRouteAllowedForRole,
  isRouteAccessibleForUser,
  normalizeRoutePath
} from './routeAccess';

/**
 * Simulates the temporal dead zone of the real circular import: `routesPath` statically
 * imports the login page, which reaches `routeAccess`. Reading `ROUTES` at module
 * evaluation time throws there, so this mock throws until the module graph has settled.
 */
const routesModule = vi.hoisted(() => {
  const state = { initialized: false };
  const actualPaths: Record<string, string> = {
    ADMIN_ACTION_CENTER: '/admin/action-center',
    ADMIN_BLACKOUT_TIMES: '/admin/blackout-times',
    CAREGIVER_ACTION_CENTER: '/dsp/action-center',
    ADMIN_CLIENT_MANAGEMENT: '/admin/client-management',
    ADMIN_EDIT_CLIENT: '/admin/client-management/:clientId/edit',
    ADMIN_DASHBOARD: '/admin/dashboard',
    ADMIN_CREATE_USER: '/admin/dsp/create',
    ADMIN_UPDATE_USER: '/admin/dsp/:id',
    ADMIN_FORMS: '/admin/forms',
    DSP_FORMS: '/dsp/forms',
    ADMIN_WORKFLOWS: '/admin/workflows',
    ADMIN_SUPPORT_TICKETS: '/admin/support-tickets',
    ADMIN_SUPPORT_TICKET_DETAIL: '/admin/support-tickets/:id',
    ADMIN_DEVELOPER_APPLICATIONS: '/admin/developer-applications',
    ADMIN_DEVELOPER_APPLICATION_DETAIL: '/admin/developer-applications/:id',
    DSP_MY_TICKETS: '/dsp/my-tickets',
    DSP_MY_TICKET_DETAIL: '/dsp/my-tickets/:id',
    DSP_CURRENT_SHIFT: '/dsp/current-shift',
    DSP_MAIN: '/dsp/main',
    ADMIN_DOCUMENT_REVIEW: '/admin/document-review',
    FAMILY_REPORTED_ISSUES: '/family/reported-issues',
    REVIEW_QUEUE: '/review-queue',
    REVIEW_QUEUE_DETAIL: '/review-queue/:id',
    ADMIN_AI_AUDIT: '/admin/ai-audit',
    ADMIN_AI_AUDIT_RUN_DETAIL: '/admin/ai-audit/:id',
    CLIENTS: '/dsp/my-clients',
    CLIENT_DETAIL: '/dsp/my-clients/:id',
    CLIENTS_ALIAS: '/clients',
    CLIENT_DETAIL_ALIAS: '/clients/:id',
    DSP_CLIENTS_ALIAS: '/dsp/clients',
    DSP_CLIENT_DETAIL_ALIAS: '/dsp/clients/:id',
    TRAINING_HUB: '/training',
    TRAINING_HUB_VIDEO: '/training/videos/:id',
    TRAINING_HUB_RESOURCE: '/training/resources/:id',
    TRAINING_HUB_ALIAS: '/training-hub',
    TRAINING_HUB_VIDEO_ALIAS: '/training-hub/videos/:id',
    TRAINING_HUB_RESOURCE_ALIAS: '/training-hub/resources/:id',
    ADMIN_TRAINING_HUB: '/admin/training-hub',
    ADMIN_SYSTEM_SETTINGS: '/admin/settings',
    ADMIN_SYSTEM_SETTINGS_ALIAS: '/admin/system-settings'
  };
  const proxy = new Proxy(
    {},
    {
      get: (_, routeName) => ({
        path: actualPaths[String(routeName)] ?? `/${String(routeName)}`
      })
    }
  );
  return { state, proxy };
});

vi.mock('@constant/routesPath', () => ({
  get ROUTES() {
    if (!routesModule.state.initialized) {
      throw new ReferenceError(
        "Cannot access 'ROUTES' before initialization — routeAccess must not read ROUTES at module load"
      );
    }
    return routesModule.proxy;
  }
}));

beforeAll(() => {
  routesModule.state.initialized = true;
});

const fullAccess = {
  canView: true,
  canCreate: true,
  canEdit: true,
  canDelete: true
};

describe('getDefaultRouteForUser', () => {
  it('never lands a DSP on an admin route, even when permissions grant the dashboard module', () => {
    expect(
      getDefaultRouteForUser(USER_ROLE.DSP, { DASHBOARD: fullAccess })
    ).toBe(ROUTES.DSP_MAIN.path);
  });

  it('sends a care coordinator to the supervisor dashboard', () => {
    expect(getDefaultRouteForUser(USER_ROLE.CARE_COORDINATOR, null)).toBe(
      ROUTES.SUPERVISOR_DASHBOARD.path
    );
  });

  it('sends an admin to the first module they can view', () => {
    expect(
      getDefaultRouteForUser(USER_ROLE.ADMIN, { CLIENTS: fullAccess })
    ).toBe(ROUTES.ADMIN_CLIENT_MANAGEMENT.path);
  });

  it('falls back to no-access when nothing is reachable', () => {
    expect(getDefaultRouteForUser(USER_ROLE.ADMIN, {})).toBe(
      ROUTES.NO_ACCESS.path
    );
    expect(getDefaultRouteForUser(undefined, null)).toBe(ROUTES.NO_ACCESS.path);
  });

  it('always returns a route the same user is allowed to open', () => {
    const cases: [string | undefined, Record<string, typeof fullAccess>][] = [
      [USER_ROLE.DSP, { DASHBOARD: fullAccess }],
      [USER_ROLE.CARE_COORDINATOR, { DASHBOARD: fullAccess }],
      [USER_ROLE.SUPERADMIN, {}],
      [USER_ROLE.ADMIN, { REPORTS: fullAccess }],
      [USER_ROLE.ADMIN, {}],
      ['CUSTOM_BILLING_ROLE', { BILLING: fullAccess }],
      [undefined, {}]
    ];

    for (const [role, permissions] of cases) {
      const route = getDefaultRouteForUser(role, permissions);
      expect(
        isRouteAccessibleForUser(route, role, permissions),
        `${role} would be redirected to an inaccessible route: ${route}`
      ).toBe(true);
    }
  });
});

describe('Client view route access', () => {
  const clientId = '7f1a2b3c-4d5e-6f70-8192-a3b4c5d6e7f8';

  it('lets a DSP open My Clients and the client detail (Checklist tab) page', () => {
    expect(
      isRouteAccessibleForUser('/dsp/my-clients', USER_ROLE.DSP, null)
    ).toBe(true);
    expect(
      isRouteAccessibleForUser(
        normalizeRoutePath(`/dsp/my-clients/${clientId}`),
        USER_ROLE.DSP,
        null
      )
    ).toBe(true);
  });

  it('keeps a DSP on the client detail route for numeric client ids', () => {
    const detailPath = normalizeRoutePath('/dsp/my-clients/1');
    expect(detailPath).toBe('/dsp/my-clients/:id');
    expect(isRouteAccessibleForUser(detailPath, USER_ROLE.DSP, null)).toBe(
      true
    );
  });

  it.each([USER_ROLE.DSP, USER_ROLE.ADMIN, USER_ROLE.SUPERADMIN])(
    'lets %s follow the short /clients and /dsp/clients links',
    (role) => {
      for (const url of [
        '/clients',
        `/clients/${clientId}`,
        '/dsp/clients',
        `/dsp/clients/${clientId}`
      ]) {
        expect(
          isRouteAccessibleForUser(normalizeRoutePath(url), role, {}),
          url
        ).toBe(true);
      }
    }
  );

  it('still keeps a DSP out of the admin client view', () => {
    expect(
      isRouteAccessibleForUser(
        normalizeRoutePath(`/admin/client-management/${clientId}/view`),
        USER_ROLE.DSP,
        { CLIENTS: fullAccess }
      )
    ).toBe(false);
  });
});

describe('Training Hub route access (#1047)', () => {
  const videoId = 'd108cc14-e867-4a84-856a-1950532f806f';

  it('lets a DSP open the hub, a video and a resource', () => {
    for (const url of [
      '/training',
      `/training/videos/${videoId}`,
      `/training/resources/${videoId}`
    ]) {
      expect(
        isRouteAccessibleForUser(normalizeRoutePath(url), USER_ROLE.DSP, null),
        url
      ).toBe(true);
    }
  });

  it.each([USER_ROLE.DSP, USER_ROLE.ADMIN, USER_ROLE.SUPERADMIN])(
    'lets %s follow the /training-hub links instead of hitting the 404 page',
    (role) => {
      for (const url of [
        '/training-hub',
        `/training-hub/videos/${videoId}`,
        `/training-hub/resources/${videoId}`
      ]) {
        expect(
          isRouteAccessibleForUser(normalizeRoutePath(url), role, {}),
          url
        ).toBe(true);
      }
    }
  );

  it('keeps the admin Training Hub behind the TRAINING_HUB module', () => {
    expect(
      isRouteAccessibleForUser('/admin/training-hub', USER_ROLE.ADMIN, {
        TRAINING_HUB: fullAccess
      })
    ).toBe(true);
    expect(
      isRouteAccessibleForUser('/admin/training-hub', USER_ROLE.ADMIN, {})
    ).toBe(false);
    expect(
      isRouteAccessibleForUser('/admin/training-hub', USER_ROLE.DSP, {
        TRAINING_HUB: fullAccess
      })
    ).toBe(false);
  });
});

describe('System Settings route access (#1075)', () => {
  it.each([USER_ROLE.ADMIN, USER_ROLE.SUPERADMIN])(
    'lets %s follow /admin/system-settings instead of hitting the 404 page',
    (role) => {
      expect(
        isRouteAccessibleForUser(
          normalizeRoutePath('/admin/system-settings?tab=tags'),
          role,
          {}
        )
      ).toBe(true);
    }
  );

  it('keeps the System Settings screen behind the SETTINGS module', () => {
    expect(
      isRouteAccessibleForUser('/admin/settings', USER_ROLE.ADMIN, {
        SETTINGS: fullAccess
      })
    ).toBe(true);
    expect(
      isRouteAccessibleForUser('/admin/settings', USER_ROLE.ADMIN, {})
    ).toBe(false);
    expect(
      isRouteAccessibleForUser('/admin/settings', USER_ROLE.DSP, {
        SETTINGS: fullAccess
      })
    ).toBe(false);
  });
});

describe('Developer applications route access', () => {
  const listPath = '/admin/developer-applications';
  const detailPath = normalizeRoutePath(
    '/admin/developer-applications/7f1a2b3c-4d5e-6f70-8192-a3b4c5d6e7f8'
  );

  it('opens list and detail for admins with the SETTINGS module', () => {
    for (const path of [listPath, detailPath]) {
      expect(
        isRouteAccessibleForUser(path, USER_ROLE.ADMIN, {
          SETTINGS: fullAccess
        })
      ).toBe(true);
      expect(isRouteAccessibleForUser(path, USER_ROLE.ADMIN, {})).toBe(false);
    }
  });

  it('opens for SuperAdmin and stays closed to DSPs', () => {
    expect(isRouteAccessibleForUser(listPath, USER_ROLE.SUPERADMIN, {})).toBe(
      true
    );
    expect(
      isRouteAccessibleForUser(detailPath, USER_ROLE.DSP, {
        SETTINGS: fullAccess
      })
    ).toBe(false);
  });
});

describe('LLM Usage route access', () => {
  const llmUsagePath = '/admin/llm-usage';

  const allPermissions = {
    DASHBOARD: fullAccess,
    REPORTS: fullAccess,
    ACTION_CENTER: fullAccess,
    DSP_MANAGEMENT: fullAccess,
    CLIENTS: fullAccess,
    AI_ANALYTICS: fullAccess,
    AI_ASSIST: fullAccess,
    FORMS: fullAccess,
    BILLING: fullAccess
  };

  it('allows SuperAdmin at the role allowlist layer', () => {
    expect(isRouteAllowedForRole(llmUsagePath, USER_ROLE.SUPERADMIN)).toBe(
      true
    );
  });

  it('blocks Admin at the role allowlist layer', () => {
    expect(isRouteAllowedForRole(llmUsagePath, USER_ROLE.ADMIN)).toBe(false);
  });

  it('is not accessible to Admin even with full module permissions', () => {
    expect(
      isRouteAccessibleForUser(llmUsagePath, USER_ROLE.ADMIN, allPermissions)
    ).toBe(false);
  });
});

describe('AI Audit route access', () => {
  const listPath = '/admin/ai-audit';
  const detailPath = normalizeRoutePath(
    '/admin/ai-audit/7f1a2b3c-4d5e-6f70-8192-a3b4c5d6e7f8'
  );

  it('normalizes run detail URLs to the registered pattern', () => {
    expect(detailPath).toBe('/admin/ai-audit/:id');
  });

  it('lets Admin open the list and a run when AI_ASSIST is viewable', () => {
    const permissions = { AI_ASSIST: fullAccess };
    expect(
      isRouteAccessibleForUser(listPath, USER_ROLE.ADMIN, permissions)
    ).toBe(true);
    expect(
      isRouteAccessibleForUser(detailPath, USER_ROLE.ADMIN, permissions)
    ).toBe(true);
  });

  it('blocks Admin without AI_ASSIST view permission', () => {
    expect(isRouteAccessibleForUser(listPath, USER_ROLE.ADMIN, {})).toBe(
      false
    );
    expect(isRouteAccessibleForUser(detailPath, USER_ROLE.ADMIN, {})).toBe(
      false
    );
  });

  it('allows SuperAdmin and keeps DSP and Care Coordinator out', () => {
    expect(isRouteAccessibleForUser(listPath, USER_ROLE.SUPERADMIN, {})).toBe(
      true
    );
    expect(
      isRouteAccessibleForUser(listPath, USER_ROLE.DSP, {
        AI_ASSIST: fullAccess
      })
    ).toBe(false);
    expect(
      isRouteAllowedForRole(detailPath, USER_ROLE.CARE_COORDINATOR)
    ).toBe(false);
  });
});

describe('Human Review Queue route access', () => {
  const listPath = '/review-queue';
  const detailPath = normalizeRoutePath(
    '/review-queue/7f1a2b3c-4d5e-6f70-8192-a3b4c5d6e7f8'
  );

  it('normalizes item URLs to the detail pattern', () => {
    expect(detailPath).toBe('/review-queue/:id');
  });

  it.each([USER_ROLE.ADMIN, USER_ROLE.SUPERADMIN, USER_ROLE.CARE_COORDINATOR])(
    'lets the %s reviewer role open the list and item detail',
    (role) => {
      expect(isRouteAccessibleForUser(listPath, role, {})).toBe(true);
      expect(isRouteAccessibleForUser(detailPath, role, {})).toBe(true);
    }
  );

  it('keeps non-reviewer roles out, even with full module permissions', () => {
    const permissions = {
      DASHBOARD: fullAccess,
      AI_ASSIST: fullAccess,
      ACTION_CENTER: fullAccess,
      SUPPORT_TICKETS: fullAccess
    };
    for (const role of [
      USER_ROLE.DSP,
      USER_ROLE.FAMILY,
      USER_ROLE.RESPONSIBLE_PARTY,
      'CUSTOM_ADMIN_ROLE',
      undefined
    ]) {
      expect(
        isRouteAccessibleForUser(listPath, role, permissions),
        `${role} list`
      ).toBe(false);
      expect(
        isRouteAccessibleForUser(detailPath, role, permissions),
        `${role} detail`
      ).toBe(false);
    }
  });
});

describe('Document review queue route access', () => {
  const path = '/admin/document-review';

  it('is gated by the FILES module for Admin', () => {
    expect(isRouteAllowedForRole(path, USER_ROLE.ADMIN)).toBe(true);
    expect(
      isRouteAccessibleForUser(path, USER_ROLE.ADMIN, { FILES: fullAccess })
    ).toBe(true);
    expect(
      isRouteAccessibleForUser(path, USER_ROLE.ADMIN, {
        DASHBOARD: fullAccess
      })
    ).toBe(false);
  });

  it('allows SuperAdmin and keeps DSPs out', () => {
    expect(isRouteAllowedForRole(path, USER_ROLE.SUPERADMIN)).toBe(true);
    expect(
      isRouteAccessibleForUser(path, USER_ROLE.DSP, { FILES: fullAccess })
    ).toBe(false);
  });
});

describe('isRouteAccessibleForUser', () => {
  it('keeps a DSP out of admin routes', () => {
    expect(
      isRouteAccessibleForUser(ROUTES.ADMIN_DASHBOARD.path, USER_ROLE.DSP, {
        DASHBOARD: fullAccess
      })
    ).toBe(false);
  });

  it('applies per-module permissions to admin portal roles', () => {
    expect(
      isRouteAccessibleForUser(ROUTES.ADMIN_DASHBOARD.path, USER_ROLE.ADMIN, {
        DASHBOARD: fullAccess
      })
    ).toBe(true);
    expect(
      isRouteAccessibleForUser(ROUTES.ADMIN_DASHBOARD.path, USER_ROLE.ADMIN, {})
    ).toBe(false);
  });

  it('protects the Integrations proof with Billing permissions', () => {
    expect(
      isRouteAccessibleForUser(
        ROUTES.ADMIN_INTEGRATIONS.path,
        USER_ROLE.ADMIN,
        { BILLING: fullAccess }
      )
    ).toBe(true);
    expect(
      isRouteAccessibleForUser(
        ROUTES.ADMIN_INTEGRATIONS_ARCHIVED.path,
        USER_ROLE.ADMIN,
        { BILLING: fullAccess }
      )
    ).toBe(true);
    expect(
      isRouteAccessibleForUser(
        ROUTES.ADMIN_INTEGRATIONS.path,
        USER_ROLE.ADMIN,
        {}
      )
    ).toBe(false);
    expect(
      isRouteAccessibleForUser(
        ROUTES.ADMIN_INTEGRATIONS_ARCHIVED.path,
        USER_ROLE.ADMIN,
        {}
      )
    ).toBe(false);
    expect(
      isRouteAccessibleForUser(ROUTES.ADMIN_INTEGRATIONS.path, USER_ROLE.DSP, {
        BILLING: fullAccess
      })
    ).toBe(false);
  });

  it('allows family users on edit-client when CLIENTS is granted', () => {
    const editPath = normalizeRoutePath(
      '/admin/client-management/7f1a2b3c-4d5e-6f70-8192-a3b4c5d6e7f8/edit'
    );
    expect(
      isRouteAccessibleForUser(editPath, USER_ROLE.FAMILY, {
        CLIENTS: fullAccess
      })
    ).toBe(true);
    expect(isRouteAccessibleForUser(editPath, USER_ROLE.FAMILY, {})).toBe(
      false
    );
  });

  it('allows admin edit-client URLs after id normalization', () => {
    const editPath = normalizeRoutePath(
      '/admin/client-management/7f1a2b3c-4d5e-6f70-8192-a3b4c5d6e7f8/edit'
    );
    expect(
      isRouteAccessibleForUser(editPath, USER_ROLE.ADMIN, {
        CLIENTS: fullAccess
      })
    ).toBe(true);
    expect(isRouteAccessibleForUser(editPath, USER_ROLE.ADMIN, {})).toBe(false);
  });

  it('protects notification destinations with the same sidebar permissions', () => {
    expect(
      isRouteAccessibleForUser(
        ROUTES.ADMIN_ACTION_CENTER.path,
        'CUSTOM_ADMIN_ROLE',
        {}
      )
    ).toBe(false);
    expect(
      isRouteAccessibleForUser(
        ROUTES.ADMIN_ACTION_CENTER.path,
        'CUSTOM_ADMIN_ROLE',
        { ACTION_CENTER: fullAccess }
      )
    ).toBe(true);
    expect(
      isRouteAccessibleForUser(
        ROUTES.ADMIN_CLIENT_MANAGEMENT.path,
        USER_ROLE.ADMIN,
        {}
      )
    ).toBe(false);
    expect(
      isRouteAccessibleForUser(ROUTES.ADMIN_WORKFLOWS.path, USER_ROLE.ADMIN, {
        WORKFLOWS: fullAccess
      })
    ).toBe(true);
  });

  it('keeps DSP notification destinations in the DSP portal', () => {
    expect(
      isRouteAccessibleForUser(
        ROUTES.CAREGIVER_ACTION_CENTER.path,
        USER_ROLE.DSP,
        null
      )
    ).toBe(true);
    expect(
      isRouteAccessibleForUser(
        ROUTES.DSP_CURRENT_SHIFT.path,
        USER_ROLE.DSP,
        null
      )
    ).toBe(true);
    expect(
      isRouteAccessibleForUser(ROUTES.ADMIN_ACTION_CENTER.path, USER_ROLE.DSP, {
        ACTION_CENTER: fullAccess
      })
    ).toBe(false);
  });

  it('gives Responsible Party the same family portal routes', () => {
    expect(
      getDefaultRouteForUser(USER_ROLE.RESPONSIBLE_PARTY, {
        WORK: fullAccess
      })
    ).toBe(ROUTES.FAMILY_SHIFT_NOTES.path);
    expect(
      isRouteAccessibleForUser(
        ROUTES.FAMILY_REPORTED_ISSUES.path,
        USER_ROLE.RESPONSIBLE_PARTY,
        { SUPPORT_TICKETS: fullAccess }
      )
    ).toBe(true);
    expect(
      isRouteAccessibleForUser(
        ROUTES.FAMILY_MESSAGES.path,
        USER_ROLE.RESPONSIBLE_PARTY,
        {}
      )
    ).toBe(false);
    expect(getDefaultRouteForUser(USER_ROLE.RESPONSIBLE_PARTY, {})).toBe(
      ROUTES.NO_ACCESS.path
    );
  });

  it('honors role-specific exclusions and family permissions', () => {
    expect(
      isRouteAccessibleForUser(ROUTES.ADMIN_FORMS.path, USER_ROLE.SUPERADMIN, {
        FORMS: fullAccess
      })
    ).toBe(false);
    expect(
      isRouteAccessibleForUser(
        ROUTES.FAMILY_REPORTED_ISSUES.path,
        USER_ROLE.FAMILY,
        {}
      )
    ).toBe(false);
    expect(
      isRouteAccessibleForUser(
        ROUTES.FAMILY_REPORTED_ISSUES.path,
        USER_ROLE.FAMILY,
        { SUPPORT_TICKETS: fullAccess }
      )
    ).toBe(true);
  });
  it('allows Family users to open admin modules granted in RBAC', () => {
    expect(
      isRouteAccessibleForUser(ROUTES.ADMIN_DASHBOARD.path, USER_ROLE.FAMILY, {
        DASHBOARD: fullAccess
      })
    ).toBe(true);
    expect(
      isRouteAccessibleForUser(
        ROUTES.ADMIN_DASHBOARD.path,
        USER_ROLE.FAMILY,
        {}
      )
    ).toBe(false);
  });
});

describe('normalizeRoutePath', () => {
  it('allows normalized client and DSP edit URLs for admins with module access', () => {
    const clientEdit = normalizeRoutePath(
      '/admin/client-management/7f1a2b3c-4d5e-6f70-8192-a3b4c5d6e7f8/edit'
    );
    expect(clientEdit).toBe('/admin/client-management/:id/edit');
    expect(
      isRouteAccessibleForUser(clientEdit, USER_ROLE.ADMIN, {
        CLIENTS: fullAccess
      })
    ).toBe(true);

    const dspEdit = normalizeRoutePath(
      '/admin/dsp/7f1a2b3c-4d5e-6f70-8192-a3b4c5d6e7f8'
    );
    expect(dspEdit).toBe('/admin/dsp/:id');
    expect(
      isRouteAccessibleForUser(dspEdit, USER_ROLE.ADMIN, {
        DSP_MANAGEMENT: fullAccess
      })
    ).toBe(true);
  });

  it('collapses id segments and strips query and hash', () => {
    expect(
      normalizeRoutePath(
        '/dsp/shift-details/7f1a2b3c-4d5e-6f70-8192-a3b4c5d6e7f8?tab=notes'
      )
    ).toBe('/dsp/shift-details/:id');
    expect(normalizeRoutePath('/admin/support-tickets/42#top')).toBe(
      '/admin/support-tickets/:id'
    );
    expect(normalizeRoutePath('/dsp/main')).toBe('/dsp/main');
  });
});

describe('notification click access matrix', () => {
  const resolve = (
    event: string,
    role: string,
    permissions: Record<string, typeof fullAccess> | null,
    canViewSupportTickets = false,
    channel?: string,
    message?: string
  ) => {
    const notification = { event, channel, message };
    const candidate = getNotificationClickPath(notification, {
      role,
      canViewSupportTickets
    });
    if (
      candidate &&
      isRouteAccessibleForUser(normalizeRoutePath(candidate), role, permissions)
    ) {
      return candidate;
    }

    const blackoutPath = getBlackoutTimesFallbackPath(notification);
    if (
      blackoutPath &&
      isRouteAccessibleForUser(
        normalizeRoutePath(blackoutPath),
        role,
        permissions
      )
    ) {
      return blackoutPath;
    }

    return null;
  };

  it('allows visible DSP destinations but not hidden DSP tickets', () => {
    expect(
      resolve(NOTIFICATION_EVENTS.GEOFENCE_ALERT, USER_ROLE.DSP, null)
    ).toBe('/dsp/current-shift');
    expect(
      resolve(NOTIFICATION_EVENTS.FORM_ASSIGNED, USER_ROLE.DSP, null)
    ).toBe('/dsp/forms');
    expect(
      resolve(
        NOTIFICATION_EVENTS.SUPPORT_TICKET_UPDATE,
        USER_ROLE.DSP,
        null,
        true
      )
    ).toBeNull();
  });

  it('requires each admin/custom-role sidebar permission', () => {
    expect(
      resolve(NOTIFICATION_EVENTS.ACTION_CENTER_UPDATE, USER_ROLE.ADMIN, {})
    ).toBeNull();
    expect(
      resolve(NOTIFICATION_EVENTS.ACTION_CENTER_UPDATE, USER_ROLE.ADMIN, {
        ACTION_CENTER: fullAccess
      })
    ).toBe('/admin/action-center');
    expect(
      resolve(
        NOTIFICATION_EVENTS.WORKFLOW_NOTIFICATION,
        'CUSTOM_ADMIN_ROLE',
        {}
      )
    ).toBeNull();
    expect(
      resolve(NOTIFICATION_EVENTS.WORKFLOW_NOTIFICATION, 'CUSTOM_ADMIN_ROLE', {
        WORKFLOWS: fullAccess
      })
    ).toBe('/admin/workflows');
  });

  it('checks Forms and Action Center access before enabling deep links', () => {
    const formTemplateId = '99999999-8888-7777-6666-555555555555';
    const actionItemId = '11111111-2222-3333-4444-555555555555';

    expect(
      resolve(
        NOTIFICATION_EVENTS.FORM_ASSIGNED,
        'CUSTOM_ADMIN_ROLE',
        {},
        false,
        `form:${formTemplateId}`
      )
    ).toBeNull();
    expect(
      resolve(
        NOTIFICATION_EVENTS.FORM_ASSIGNED,
        'CUSTOM_ADMIN_ROLE',
        { FORMS: fullAccess },
        false,
        `form:${formTemplateId}`
      )
    ).toBe(`/admin/forms?templateId=${formTemplateId}`);
    expect(
      resolve(
        NOTIFICATION_EVENTS.ACTION_CENTER_UPDATE,
        'CUSTOM_ADMIN_ROLE',
        {},
        false,
        `ac:${actionItemId}`
      )
    ).toBeNull();
    expect(
      resolve(
        NOTIFICATION_EVENTS.ACTION_CENTER_UPDATE,
        'CUSTOM_ADMIN_ROLE',
        { ACTION_CENTER: fullAccess },
        false,
        `ac:${actionItemId}`
      )
    ).toBe(`/admin/action-center?actionItemId=${actionItemId}`);
  });

  it('falls back to Blackout Times when Action Center is not in the sidebar', () => {
    const actionItemId = '11111111-2222-3333-4444-555555555555';
    const exceptionId = 'aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee';
    const message = `DSP requested an exception. <!--rg-blackout-exception:${exceptionId}-->`;

    expect(
      resolve(
        NOTIFICATION_EVENTS.ACTION_CENTER_UPDATE,
        'CUSTOM_ADMIN_ROLE',
        { BLACKOUT_TIMES: fullAccess },
        false,
        `ac:${actionItemId}`,
        message
      )
    ).toBe(`/admin/blackout-times?tab=exceptions&exceptionId=${exceptionId}`);
    expect(
      resolve(
        NOTIFICATION_EVENTS.ACTION_CENTER_UPDATE,
        'CUSTOM_ADMIN_ROLE',
        {},
        false,
        `ac:${actionItemId}`,
        message
      )
    ).toBeNull();
  });

  it('does not route admin shift or SuperAdmin assigned-form notices', () => {
    expect(
      resolve(NOTIFICATION_EVENTS.SHIFT_TIME_OVERLAP, USER_ROLE.ADMIN, {
        WORK: fullAccess
      })
    ).toBeNull();
    expect(
      resolve(NOTIFICATION_EVENTS.FORM_ASSIGNED, USER_ROLE.SUPERADMIN, {
        FORMS: fullAccess
      })
    ).toBeNull();
  });

  it('keeps CC and Family clicks inside their permitted portals', () => {
    expect(
      resolve(
        NOTIFICATION_EVENTS.WORKFLOW_NOTIFICATION,
        USER_ROLE.CARE_COORDINATOR,
        null
      )
    ).toBeNull();
    expect(
      resolve(
        NOTIFICATION_EVENTS.SUPPORT_TICKET_UPDATE,
        USER_ROLE.FAMILY,
        { SUPPORT_TICKETS: fullAccess },
        true
      )
    ).toBe('/family/reported-issues');
  });
});
