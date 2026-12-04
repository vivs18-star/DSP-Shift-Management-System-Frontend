import type { AnalyticsDeepLink } from '../types';

/** Must stay in sync with RiverGrandAPI `ADMIN_ANALYTICS_ROUTES`. */
export const ANALYTICS_ROUTES: Record<string, { path: string; label: string }> = {
  ADMIN_DASHBOARD: { path: '/admin/dashboard', label: 'Admin Dashboard' },
  ADMIN_REPORTS: { path: '/admin/reports', label: 'Reports' },
  ADMIN_BILLING: { path: '/admin/billing', label: 'Billing' },
  ADMIN_PENDING_HOURS: {
    path: '/admin/reports/pending-hours',
    label: 'Pending Hours Report'
  },
  ADMIN_AI_ASSIST: { path: '/admin/ai-assist', label: 'AI Assist' },
  ADMIN_AI_ASSIST_QUEUE: { path: '/admin/ai-assist/queue', label: 'AI Review Queue' },
  ADMIN_ACTION_CENTER: { path: '/admin/action-center', label: 'Action Center' },
  ADMIN_SUPPORT_TICKETS: { path: '/admin/support-tickets', label: 'Support Tickets' },
  ADMIN_CLIENT_MANAGEMENT: {
    path: '/admin/client-management',
    label: 'Client Management'
  },
  ADMIN_DSP_MANAGEMENT: { path: '/admin/dsp-management', label: 'DSP Management' },
  ADMIN_SHIFTS: { path: '/admin/shifts', label: 'Shifts & Visits' },
  ADMIN_AUDIT_LOGS: { path: '/admin/audit-logs', label: 'Audit Logs' },
  ADMIN_CERTIFICATIONS: {
    path: '/admin/certifications-licenses',
    label: 'Certifications & Licenses'
  },
  ADMIN_TRAINING_HUB: { path: '/admin/training-hub', label: 'Training Hub' },
  ADMIN_BLACKOUT_TIMES: { path: '/admin/blackout-times', label: 'Blackout Times' },
  ADMIN_DSP_AVAILABILITY: {
    path: '/admin/dsp-availability',
    label: 'DSP Availability'
  }
};

const pathByLabel = Object.fromEntries(
  Object.values(ANALYTICS_ROUTES).map((route) => [
    route.label.toLowerCase(),
    route.path
  ])
);

export const resolveAnalyticsLinkPath = (link: {
  path?: unknown;
  route_key?: unknown;
  label?: unknown;
}): string => {
  const rawPath = String(link.path || '').trim();
  if (rawPath.startsWith('/')) return rawPath;

  const key = String(link.route_key || rawPath || '')
    .trim()
    .toUpperCase();
  if (ANALYTICS_ROUTES[key]) return ANALYTICS_ROUTES[key].path;

  const label = String(link.label || '').trim().toLowerCase();
  return pathByLabel[label] || '';
};

export const resolveAnalyticsDeepLinks = (
  links?: AnalyticsDeepLink[] | null
): AnalyticsDeepLink[] => {
  if (!links?.length) return [];
  const seen = new Set<string>();
  const resolved: AnalyticsDeepLink[] = [];

  for (const link of links) {
    if (!link || typeof link !== 'object') continue;
    const path = resolveAnalyticsLinkPath(link);
    if (!path || seen.has(path)) continue;
    seen.add(path);
    resolved.push({
      ...link,
      path,
      label: link.label || link.route_key || path
    });
  }

  return resolved;
};
