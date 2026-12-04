import {
  USER_ROLE,
  SYSTEM_ROLE_SLUGS,
  effectiveAdminPortalRoleSlug,
  isFamilyPortalRole
} from '@api/types/user.dto';
import { isReviewQueueReviewerRole } from '@config/reviewQueueAccess';
import { ROUTES } from '@constant/routesPath';
import { IconNameType } from '@lib/Common/Icon';

export interface SidebarSubMenuItem {
  icon: IconNameType;
  labelKey: string;
  path: string;
  roles: string[];
  activePaths?: string[];
  rbacModule?: string;
  systemOnly?: boolean;
}

export const SIDEBAR_SECTIONS = [
  'overview',
  'people',
  'scheduling',
  'complianceTraining',
  'communication',
  'records',
  'ai',
  'billing',
  'settings'
] as const;

export type SidebarSectionKey = (typeof SIDEBAR_SECTIONS)[number];

export interface SidebarMenuItem {
  icon: IconNameType;
  labelKey: string;
  path?: string;
  roles: string[];
  activePaths?: string[];
  rbacModule?: string;
  systemOnly?: boolean;
  /** Only the Human Review Queue reviewer roles see this entry. */
  reviewerOnly?: boolean;
  sectionKey?: SidebarSectionKey;
  children?: SidebarSubMenuItem[];
}

export const sidebarMenuItems: SidebarMenuItem[] = [
  {
    icon: 'home',
    labelKey: 'dashboard',
    sectionKey: 'overview',
    path: ROUTES.ADMIN_DASHBOARD.path,
    roles: [USER_ROLE.ADMIN, USER_ROLE.SUPERADMIN],
    activePaths: [
      ROUTES.ADMIN_CAREGIVER_VISITS.path,
      ROUTES.VISIT_DETAILS.path
    ],
    rbacModule: 'DASHBOARD'
  },
  {
    icon: 'report',
    labelKey: 'reports',
    sectionKey: 'overview',
    path: ROUTES.ADMIN_REPORTS.path,
    roles: [USER_ROLE.ADMIN, USER_ROLE.SUPERADMIN],
    rbacModule: 'REPORTS'
  },
  {
    icon: 'alerttriangle',
    labelKey: 'actionCenter',
    sectionKey: 'overview',
    path: ROUTES.ADMIN_ACTION_CENTER.path,
    roles: [USER_ROLE.ADMIN, USER_ROLE.SUPERADMIN],
    rbacModule: 'ACTION_CENTER'
  },
  {
    icon: 'calendaroutline',
    labelKey: 'dspManagement',
    sectionKey: 'people',
    path: ROUTES.ADMIN_CAREGIVER_MANAGEMENT.path,
    roles: [USER_ROLE.ADMIN, USER_ROLE.SUPERADMIN],
    activePaths: [
      ROUTES.ADMIN_CREATE_USER.path,
      ROUTES.ADMIN_UPDATE_USER.path,
      ROUTES.ADMIN_DSP_DETAIL.path,
      ROUTES.ADMIN_DSP_AVAILABILITY.path
    ],
    rbacModule: 'DSP_MANAGEMENT'
  },
  {
    icon: 'mapPin',
    labelKey: 'dspMatch',
    sectionKey: 'people',
    path: ROUTES.ADMIN_DSP_MATCH.path,
    roles: [USER_ROLE.ADMIN, USER_ROLE.SUPERADMIN],
    rbacModule: 'DSP_MANAGEMENT'
  },
  {
    icon: 'clientmanagement',
    labelKey: 'clientManagement',
    sectionKey: 'people',
    path: ROUTES.ADMIN_CLIENT_MANAGEMENT.path,
    roles: [USER_ROLE.ADMIN, USER_ROLE.SUPERADMIN],
    activePaths: [
      ROUTES.ADMIN_CREATE_CLIENT.path,
      ROUTES.ADMIN_EDIT_CLIENT.path,
      ROUTES.ADMIN_VIEW_CLIENT.path
    ],
    rbacModule: 'CLIENTS'
  },
  {
    icon: 'users',
    labelKey: 'careCoordinators',
    sectionKey: 'people',
    path: ROUTES.ADMIN_CARE_COORDINATORS.path,
    roles: [USER_ROLE.ADMIN, USER_ROLE.SUPERADMIN],
    rbacModule: 'CARE_COORDINATORS'
  },
  {
    icon: 'users',
    labelKey: 'users',
    sectionKey: 'people',
    path: ROUTES.ADMIN_ALL_USERS.path,
    roles: [USER_ROLE.ADMIN, USER_ROLE.SUPERADMIN],
    rbacModule: 'USERS'
  },
  {
    icon: 'users',
    labelKey: 'responsibleParties',
    sectionKey: 'people',
    path: ROUTES.ADMIN_RESPONSIBLE_PARTIES.path,
    roles: [USER_ROLE.ADMIN, USER_ROLE.SUPERADMIN],
    rbacModule: 'USERS'
  },
  {
    icon: 'patientdouble',
    labelKey: 'groups',
    sectionKey: 'people',
    path: ROUTES.ADMIN_GROUPS.path,
    roles: [USER_ROLE.ADMIN, USER_ROLE.SUPERADMIN],
    rbacModule: 'GROUPS'
  },
  {
    icon: 'calendaroutline',
    labelKey: 'blackoutTimes',
    sectionKey: 'scheduling',
    path: ROUTES.ADMIN_BLACKOUT_TIMES.path,
    roles: [USER_ROLE.ADMIN, USER_ROLE.SUPERADMIN],
    rbacModule: 'BLACKOUT_TIMES'
  },
  {
    icon: 'calendaroutline',
    labelKey: 'events',
    sectionKey: 'scheduling',
    path: ROUTES.ADMIN_EVENTS.path,
    roles: [USER_ROLE.ADMIN, USER_ROLE.SUPERADMIN],
    rbacModule: 'EVENTS'
  },
  {
    icon: 'submitted',
    labelKey: 'certificationsLicenses',
    sectionKey: 'complianceTraining',
    path: ROUTES.ADMIN_CERTIFICATIONS_LICENSES.path,
    roles: [USER_ROLE.ADMIN, USER_ROLE.SUPERADMIN],
    rbacModule: 'CERTIFICATIONS_LICENSES'
  },
  {
    icon: 'report',
    labelKey: 'continuingEducation',
    sectionKey: 'complianceTraining',
    path: ROUTES.ADMIN_CONTINUING_EDUCATION.path,
    roles: [USER_ROLE.ADMIN, USER_ROLE.SUPERADMIN],
    rbacModule: 'CONTINUING_EDUCATION'
  },
  {
    icon: 'graduationcap',
    labelKey: 'trainingHub',
    sectionKey: 'complianceTraining',
    path: ROUTES.ADMIN_TRAINING_HUB.path,
    roles: [USER_ROLE.ADMIN, USER_ROLE.SUPERADMIN],
    rbacModule: 'TRAINING_HUB'
  },
  {
    icon: 'message',
    labelKey: 'chat',
    sectionKey: 'communication',
    path: ROUTES.ADMIN_CHAT.path,
    roles: [USER_ROLE.ADMIN, USER_ROLE.SUPERADMIN],
    rbacModule: 'MESSAGES'
  },
  {
    icon: 'bell',
    labelKey: 'announcements',
    sectionKey: 'communication',
    path: ROUTES.ADMIN_ANNOUNCEMENTS.path,
    roles: [USER_ROLE.ADMIN, USER_ROLE.SUPERADMIN],
    rbacModule: 'ANNOUNCEMENTS'
  },
  {
    icon: 'staroutline',
    labelKey: 'releases',
    sectionKey: 'communication',
    path: ROUTES.ADMIN_RELEASE_UPDATES.path,
    roles: [USER_ROLE.ADMIN, USER_ROLE.SUPERADMIN],
    rbacModule: 'RELEASE_UPDATES'
  },
  {
    icon: 'supportticket',
    labelKey: 'supportTickets',
    sectionKey: 'communication',
    path: ROUTES.ADMIN_SUPPORT_TICKETS.path,
    roles: [USER_ROLE.ADMIN, USER_ROLE.SUPERADMIN],
    activePaths: [ROUTES.ADMIN_SUPPORT_TICKET_DETAIL.path],
    rbacModule: 'SUPPORT_TICKETS'
  },
  {
    icon: 'doc',
    labelKey: 'forms',
    sectionKey: 'records',
    roles: [USER_ROLE.ADMIN, USER_ROLE.SUPERADMIN],
    children: [
      {
        icon: 'doc',
        labelKey: 'formBuilder',
        path: ROUTES.ADMIN_FORM_BUILDER.path,
        roles: [USER_ROLE.ADMIN, USER_ROLE.SUPERADMIN],
        rbacModule: 'FORM_BUILDER'
      },
      {
        icon: 'submitted',
        labelKey: 'formsList',
        path: ROUTES.ADMIN_FORMS.path,
        roles: [USER_ROLE.ADMIN],
        rbacModule: 'FORMS'
      }
    ]
  },
  {
    icon: 'clock',
    labelKey: 'shifts',
    sectionKey: 'records',
    path: ROUTES.ADMIN_VISITS.path,
    roles: [USER_ROLE.ADMIN, USER_ROLE.SUPERADMIN],
    rbacModule: 'WORK'
  },
  {
    icon: 'folderopen',
    labelKey: 'files',
    sectionKey: 'records',
    path: ROUTES.ADMIN_FILES.path,
    roles: [USER_ROLE.ADMIN, USER_ROLE.SUPERADMIN],
    rbacModule: 'FILES'
  },
  {
    icon: 'shieldCheck',
    labelKey: 'documentReview',
    sectionKey: 'records',
    path: ROUTES.ADMIN_DOCUMENT_REVIEW.path,
    roles: [USER_ROLE.ADMIN, USER_ROLE.SUPERADMIN],
    rbacModule: 'FILES'
  },
  {
    icon: 'workflow',
    labelKey: 'workflows',
    sectionKey: 'records',
    path: ROUTES.ADMIN_WORKFLOWS.path,
    roles: [USER_ROLE.ADMIN, USER_ROLE.SUPERADMIN],
    rbacModule: 'WORKFLOWS'
  },
  {
    icon: 'shieldCheck',
    labelKey: 'reviewQueue',
    sectionKey: 'records',
    path: ROUTES.REVIEW_QUEUE.path,
    roles: [USER_ROLE.ADMIN, USER_ROLE.SUPERADMIN],
    activePaths: [ROUTES.REVIEW_QUEUE_DETAIL.path],
    reviewerOnly: true
  },
  {
    icon: 'chartline',
    labelKey: 'aiAnalytics',
    sectionKey: 'ai',
    path: ROUTES.ADMIN_AI_ANALYTICS.path,
    roles: [USER_ROLE.ADMIN, USER_ROLE.SUPERADMIN],
    rbacModule: 'AI_ANALYTICS'
  },
  {
    icon: 'chartline',
    labelKey: 'llmUsage',
    sectionKey: 'ai',
    path: ROUTES.ADMIN_LLM_USAGE.path,
    roles: [USER_ROLE.SUPERADMIN]
  },
  {
    icon: 'aiassist',
    labelKey: 'aiAssist',
    sectionKey: 'ai',
    path: ROUTES.ADMIN_AI_ASSIST.path,
    roles: [USER_ROLE.ADMIN, USER_ROLE.SUPERADMIN],
    activePaths: [ROUTES.ADMIN_AI_ASSIST_QUEUE.path],
    rbacModule: 'AI_ASSIST'
  },
  {
    icon: 'report',
    labelKey: 'summarizeClientNotes',
    sectionKey: 'ai',
    path: ROUTES.ADMIN_SUMMARIZE_CLIENT_NOTES.path,
    roles: [USER_ROLE.ADMIN, USER_ROLE.SUPERADMIN],
    rbacModule: 'AI_ASSIST'
  },
  {
    icon: 'shield',
    labelKey: 'aiAudit',
    sectionKey: 'ai',
    path: ROUTES.ADMIN_AI_AUDIT.path,
    roles: [USER_ROLE.ADMIN, USER_ROLE.SUPERADMIN],
    activePaths: [ROUTES.ADMIN_AI_AUDIT_RUN_DETAIL.path],
    rbacModule: 'AI_ASSIST'
  },
  {
    icon: 'billing',
    labelKey: 'billing',
    sectionKey: 'billing',
    path: ROUTES.ADMIN_BILLING.path,
    roles: [USER_ROLE.ADMIN, USER_ROLE.SUPERADMIN],
    rbacModule: 'BILLING'
  },
  {
    icon: 'link',
    labelKey: 'integrations',
    sectionKey: 'billing',
    path: ROUTES.ADMIN_INTEGRATIONS.path,
    roles: [USER_ROLE.ADMIN, USER_ROLE.SUPERADMIN],
    rbacModule: 'BILLING'
  },
  {
    icon: 'setting',
    labelKey: 'systemSettings',
    sectionKey: 'settings',
    path: ROUTES.ADMIN_SYSTEM_SETTINGS.path,
    roles: [USER_ROLE.ADMIN, USER_ROLE.SUPERADMIN],
    rbacModule: 'SETTINGS'
  },
  {
    icon: 'shield',
    labelKey: 'rolesPermissions',
    sectionKey: 'settings',
    path: ROUTES.ADMIN_ROLES_PERMISSIONS.path,
    roles: [USER_ROLE.ADMIN, USER_ROLE.SUPERADMIN],
    systemOnly: true
  },
  {
    icon: 'keyRound',
    labelKey: 'developerApplications',
    sectionKey: 'settings',
    path: ROUTES.ADMIN_DEVELOPER_APPLICATIONS.path,
    roles: [USER_ROLE.ADMIN, USER_ROLE.SUPERADMIN],
    activePaths: [ROUTES.ADMIN_DEVELOPER_APPLICATION_DETAIL.path],
    rbacModule: 'SETTINGS'
  },
  {
    icon: 'notification',
    labelKey: 'emailAlertSystem',
    sectionKey: 'settings',
    path: ROUTES.ADMIN_EMAIL_ALERT_SYSTEM.path,
    roles: [USER_ROLE.ADMIN, USER_ROLE.SUPERADMIN],
    rbacModule: 'EMAIL_ALERTS'
  },
  {
    icon: 'archive',
    labelKey: 'auditLogs',
    sectionKey: 'settings',
    path: ROUTES.ADMIN_AUDIT_LOGS.path,
    roles: [USER_ROLE.ADMIN, USER_ROLE.SUPERADMIN],
    rbacModule: 'AUDIT_LOGS'
  },
  {
    icon: 'home',
    labelKey: 'main',
    path: ROUTES.DSP_MAIN.path,
    roles: [USER_ROLE.DSP]
  },
  {
    icon: 'calendaroutline',
    labelKey: 'events',
    path: ROUTES.DSP_EVENTS.path,
    roles: [USER_ROLE.DSP]
  },
  {
    icon: 'timer',
    labelKey: 'currentShift',
    path: ROUTES.DSP_CURRENT_SHIFT.path,
    roles: [USER_ROLE.DSP]
  },
  {
    icon: 'messagecheck',
    labelKey: 'chat',
    path: ROUTES.CAREGIVER_MESSAGES.path,
    roles: [USER_ROLE.DSP]
  },
  {
    icon: 'alerttriangle',
    labelKey: 'actionCenter',
    path: ROUTES.CAREGIVER_ACTION_CENTER.path,
    roles: [USER_ROLE.DSP]
  },
  {
    icon: 'doc',
    labelKey: 'dspForms',
    path: ROUTES.DSP_FORMS.path,
    roles: [USER_ROLE.DSP]
  },
  {
    icon: 'graduationcap',
    labelKey: 'trainingHub',
    path: ROUTES.TRAINING_HUB.path,
    roles: [USER_ROLE.DSP],
    activePaths: [
      ROUTES.TRAINING_HUB_VIDEO.path,
      ROUTES.TRAINING_HUB_RESOURCE.path
    ]
  },
  {
    icon: 'supportticket',
    labelKey: 'mySupportTickets',
    path: ROUTES.DSP_MY_TICKETS.path,
    roles: [USER_ROLE.DSP],
    activePaths: [ROUTES.DSP_MY_TICKET_DETAIL.path],
    rbacModule: 'SUPPORT_TICKETS'
  },
  {
    icon: 'supportticket',
    labelKey: 'mySupportTickets',
    path: ROUTES.ADMIN_SUPPORT_TICKETS.path,
    roles: [USER_ROLE.CARE_COORDINATOR],
    activePaths: [ROUTES.ADMIN_SUPPORT_TICKET_DETAIL.path],
    rbacModule: 'SUPPORT_TICKETS'
  },
  {
    icon: 'shieldCheck',
    labelKey: 'reviewQueue',
    path: ROUTES.REVIEW_QUEUE.path,
    roles: [USER_ROLE.CARE_COORDINATOR],
    activePaths: [ROUTES.REVIEW_QUEUE_DETAIL.path],
    reviewerOnly: true
  },
  {
    icon: 'doc',
    labelKey: 'familyShiftNotes',
    path: ROUTES.FAMILY_SHIFT_NOTES.path,
    roles: [USER_ROLE.FAMILY],
    rbacModule: 'WORK'
  },
  {
    icon: 'supportticket',
    labelKey: 'familyReportedIssues',
    path: ROUTES.FAMILY_REPORTED_ISSUES.path,
    roles: [USER_ROLE.FAMILY],
    rbacModule: 'SUPPORT_TICKETS'
  },
  {
    icon: 'messagecheck',
    labelKey: 'chat',
    path: ROUTES.FAMILY_MESSAGES.path,
    roles: [USER_ROLE.FAMILY],
    rbacModule: 'MESSAGES'
  }
];

/** Family portal has dedicated pages for these modules; admin nav is hidden for them. */
const FAMILY_NATIVE_MODULES = new Set(['WORK', 'MESSAGES', 'SUPPORT_TICKETS']);

type MenuVisibilityItem = Pick<
  SidebarMenuItem,
  'roles' | 'rbacModule' | 'systemOnly' | 'reviewerOnly'
>;

const isAdminPortalMenuItem = (item: MenuVisibilityItem): boolean =>
  item.roles.includes(USER_ROLE.ADMIN) ||
  item.roles.includes(USER_ROLE.SUPERADMIN);

const isMenuItemVisible = (
  item: MenuVisibilityItem,
  effectiveRole: string,
  actualSlug: string,
  permissions?: Record<string, { canView: boolean }> | null
): boolean => {
  if (isFamilyPortalRole(effectiveRole)) {
    if (item.systemOnly || item.reviewerOnly) return false;

    const isFamilyItem = item.roles.some((role) => isFamilyPortalRole(role));
    const isAdminItem = isAdminPortalMenuItem(item);
    if (!isFamilyItem && !isAdminItem) return false;

    if (!item.rbacModule) return isFamilyItem;

    if (!(permissions?.[item.rbacModule]?.canView ?? false)) return false;
    if (isFamilyItem) return true;

    return !FAMILY_NATIVE_MODULES.has(item.rbacModule);
  }

  if (!item.roles.includes(effectiveRole)) return false;
  // Custom roles share the admin portal but are not review-queue reviewers.
  if (item.reviewerOnly && !isReviewQueueReviewerRole(actualSlug)) {
    return false;
  }
  if (effectiveRole === USER_ROLE.SUPERADMIN) return true;
  if (effectiveRole === USER_ROLE.DSP) return true;

  if (
    item.systemOnly &&
    !(SYSTEM_ROLE_SLUGS as readonly string[]).includes(actualSlug)
  ) {
    return false;
  }

  if (item.rbacModule && permissions) {
    return permissions[item.rbacModule]?.canView ?? false;
  }

  return true;
};

const childToMenuItem = (
  child: SidebarSubMenuItem,
  sectionKey?: SidebarSectionKey
): SidebarMenuItem => ({
  icon: child.icon,
  labelKey: child.labelKey,
  path: child.path,
  roles: child.roles,
  activePaths: child.activePaths,
  rbacModule: child.rbacModule,
  systemOnly: child.systemOnly,
  sectionKey
});

export type SidebarNavEntry =
  | { type: 'section'; sectionKey: SidebarSectionKey }
  | { type: 'item'; item: SidebarMenuItem };

/** Insert a section label before each run of admin items that share a section. */
export const toSidebarNavEntries = (
  items: SidebarMenuItem[]
): SidebarNavEntry[] => {
  const entries: SidebarNavEntry[] = [];
  let currentSection: SidebarSectionKey | undefined;

  items.forEach((item) => {
    if (item.sectionKey && item.sectionKey !== currentSection) {
      entries.push({ type: 'section', sectionKey: item.sectionKey });
      currentSection = item.sectionKey;
    } else if (!item.sectionKey) {
      currentSection = undefined;
    }

    entries.push({ type: 'item', item });
  });

  return entries;
};

export const getMenuItemByRole = (
  userRole: string,
  permissions?: Record<string, { canView: boolean }> | null
): SidebarMenuItem[] => {
  const effectiveRole = effectiveAdminPortalRoleSlug(userRole);
  const actualSlug = userRole?.toUpperCase() ?? '';

  return sidebarMenuItems
    .map((item) => {
      if (!item.children?.length) return item;

      const visibleChildren = item.children.filter((child) =>
        isMenuItemVisible(child, effectiveRole, actualSlug, permissions)
      );

      if (visibleChildren.length === 0) return null;
      if (visibleChildren.length === 1) {
        return childToMenuItem(visibleChildren[0], item.sectionKey);
      }

      return { ...item, children: visibleChildren };
    })
    .filter((item): item is SidebarMenuItem => {
      if (!item) return false;
      return isMenuItemVisible(item, effectiveRole, actualSlug, permissions);
    });
};

export type FlatSidebarMenuItem = SidebarSubMenuItem & { icon: IconNameType };

const sidebarPathSectionMap = (): Map<string, SidebarSectionKey> => {
  const map = new Map<string, SidebarSectionKey>();
  for (const item of sidebarMenuItems) {
    if (!item.sectionKey) continue;
    if (item.path) map.set(item.path, item.sectionKey);
    for (const child of item.children ?? []) {
      map.set(child.path, item.sectionKey);
    }
  }
  return map;
};

export type QuickActionSectionGroup = {
  sectionKey: SidebarSectionKey;
  items: FlatSidebarMenuItem[];
};

/** Groups flat nav links by admin sidebar section; sorts each bucket with `compareItems`. */
export function groupFlatMenuItemsBySidebarSection(
  items: FlatSidebarMenuItem[],
  compareItems: (a: FlatSidebarMenuItem, b: FlatSidebarMenuItem) => number = (
    a,
    b
  ) => a.labelKey.localeCompare(b.labelKey)
): QuickActionSectionGroup[] {
  const pathSection = sidebarPathSectionMap();
  const bySection = new Map<SidebarSectionKey, FlatSidebarMenuItem[]>();

  for (const item of items) {
    const section = pathSection.get(item.path);
    if (!section) continue;
    const list = bySection.get(section) ?? [];
    list.push(item);
    bySection.set(section, list);
  }

  return SIDEBAR_SECTIONS.filter(
    (key) => (bySection.get(key)?.length ?? 0) > 0
  ).map((sectionKey) => ({
    sectionKey,
    items: [...(bySection.get(sectionKey) ?? [])].sort(compareItems)
  }));
}

export const flattenSidebarMenuItems = (
  items: SidebarMenuItem[]
): FlatSidebarMenuItem[] =>
  items.flatMap((item) => {
    if (item.children?.length) {
      return item.children.map((child) => ({
        ...child,
        icon: child.icon
      }));
    }

    if (!item.path) return [];

    return [
      {
        icon: item.icon,
        labelKey: item.labelKey,
        path: item.path,
        roles: item.roles,
        activePaths: item.activePaths,
        rbacModule: item.rbacModule,
        systemOnly: item.systemOnly
      }
    ];
  });

export type RbacModuleSidebarPresentation = {
  icon: IconNameType;
  labelKey: string;
};

/** First matching admin-sidebar entry for an RBAC module (icon + sidebar labelKey). */
export function getSidebarPresentationForRbacModule(
  rbacModule: string
): RbacModuleSidebarPresentation | null {
  for (const item of sidebarMenuItems) {
    if (item.rbacModule === rbacModule) {
      return { icon: item.icon, labelKey: item.labelKey };
    }
    for (const child of item.children ?? []) {
      if (child.rbacModule === rbacModule) {
        return { icon: child.icon, labelKey: child.labelKey };
      }
    }
  }
  return null;
}

export type RbacModuleSectionGroup = {
  /** Sidebar section key, or null for modules not present in the admin nav. */
  sectionKey: SidebarSectionKey | null;
  modules: string[];
};

/**
 * Groups RBAC modules in admin-sidebar order (section + item order).
 * Modules with no sidebar entry are appended under `sectionKey: null`.
 */
export function getRbacModulesGroupedBySidebar(
  allModules: readonly string[]
): RbacModuleSectionGroup[] {
  const remaining = new Set(allModules);
  const seen = new Set<string>();
  const sectionModules = new Map<SidebarSectionKey, string[]>();

  const addModule = (sectionKey: SidebarSectionKey, module: string) => {
    if (!remaining.has(module) || seen.has(module)) return;
    seen.add(module);
    remaining.delete(module);
    const list = sectionModules.get(sectionKey) ?? [];
    list.push(module);
    sectionModules.set(sectionKey, list);
  };

  for (const item of sidebarMenuItems) {
    if (!item.sectionKey) continue;
    if (item.children?.length) {
      for (const child of item.children) {
        if (child.rbacModule) addModule(item.sectionKey, child.rbacModule);
      }
    } else if (item.rbacModule) {
      addModule(item.sectionKey, item.rbacModule);
    }
  }

  const groups: RbacModuleSectionGroup[] = SIDEBAR_SECTIONS.filter(
    (key) => (sectionModules.get(key)?.length ?? 0) > 0
  ).map((key) => ({
    sectionKey: key,
    modules: sectionModules.get(key) ?? []
  }));

  if (remaining.size > 0) {
    groups.push({
      sectionKey: null,
      modules: [...remaining].sort((a, b) => a.localeCompare(b))
    });
  }

  return groups;
}
