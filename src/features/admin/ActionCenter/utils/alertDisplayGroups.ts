import type {
  ActionItem,
  ActionItemPriority,
  AlertDisplayGroup,
  AlertType
} from '../api/types';

export type { AlertDisplayGroup };

export const ALERT_DISPLAY_GROUP_ORDER: AlertDisplayGroup[] = [
  'INCIDENT_OCCURRED',
  'SHIFT_FORMS',
  'ADD_GEOFENCE',
  'NEW_BEHAVIOR',
  'TWO_TO_ONE_DISCREPANCY'
];

export const ALERT_TYPES_BY_DISPLAY_GROUP: Record<
  AlertDisplayGroup,
  AlertType[]
> = {
  INCIDENT_OCCURRED: [
    'AI_INCIDENT_DETECTED',
    'MANUAL_INCIDENT_REPORTED',
    'INCIDENT_KEYWORD_DETECTED'
  ],
  SHIFT_FORMS: ['SHIFT_FORM_SUBMISSION'],
  ADD_GEOFENCE: ['GEOFENCE_SUGGESTION'],
  NEW_BEHAVIOR: ['NEW_BEHAVIOR_PRESENTED'],
  TWO_TO_ONE_DISCREPANCY: ['TWO_TO_ONE_DISCREPANCY']
};

const alertTypeToGroup = new Map<AlertType, AlertDisplayGroup>();
for (const group of ALERT_DISPLAY_GROUP_ORDER) {
  for (const alertType of ALERT_TYPES_BY_DISPLAY_GROUP[group]) {
    alertTypeToGroup.set(alertType, group);
  }
}

export function resolveAlertDisplayGroup(
  alertType: AlertType | null | undefined
): AlertDisplayGroup | null {
  if (!alertType) return null;
  return alertTypeToGroup.get(alertType) ?? null;
}

export type AlertGroupPriorityCounts = {
  high: number;
  medium: number;
  low: number;
};

export type AlertGroupSummary = {
  id: AlertDisplayGroup;
  total: number;
  priorityCounts: AlertGroupPriorityCounts;
  mostRecentAt: string | null;
};

function normalizePriorityBucket(
  priority: ActionItemPriority
): keyof AlertGroupPriorityCounts {
  if (priority === 'HIGH' || priority === 'URGENT') return 'high';
  if (priority === 'MEDIUM') return 'medium';
  return 'low';
}

export function buildAlertGroupSummaries(
  items: ActionItem[]
): AlertGroupSummary[] {
  const alerts = items.filter((item) => item.type === 'ALERT');

  return ALERT_DISPLAY_GROUP_ORDER.map((groupId) => {
    const types = new Set(ALERT_TYPES_BY_DISPLAY_GROUP[groupId]);
    const inGroup = alerts.filter(
      (item) => item.alertType && types.has(item.alertType)
    );

    const priorityCounts: AlertGroupPriorityCounts = {
      high: 0,
      medium: 0,
      low: 0
    };

    let mostRecentAt: string | null = null;
    let mostRecentMs = -1;

    for (const item of inGroup) {
      priorityCounts[normalizePriorityBucket(item.priority)] += 1;
      const ms = new Date(item.createdAt).getTime();
      if (!Number.isNaN(ms) && ms > mostRecentMs) {
        mostRecentMs = ms;
        mostRecentAt = item.createdAt;
      }
    }

    return {
      id: groupId,
      total: inGroup.length,
      priorityCounts,
      mostRecentAt
    };
  });
}
