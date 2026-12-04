import i18n from '@/i18n';

import type { AlertType, ActionItem } from '../api/types';

function tActionCenter(key: string, options?: Record<string, unknown>) {
  return i18n.t(key, { ns: 'actionCenter', ...options });
}

const ALERT_TYPE_I18N_KEYS: Partial<Record<AlertType, string>> = {
  MISSING_CLOCK_OUT: 'actionItem.alertTypes.missing_clock_out',
  GEO_FENCE_VIOLATION: 'actionItem.alertTypes.geo_fence_violation',
  GEOFENCE_SUGGESTION: 'actionItem.alertTypes.geofence_suggestion',
  START_TIME_DEVIATION: 'actionItem.alertTypes.start_time_deviation',
  END_TIME_DEVIATION: 'actionItem.alertTypes.end_time_deviation',
  CARE_PLAN_VERSION_UPDATED: 'actionItem.alertTypes.care_plan_version_updated',
  CARE_PLAN_RENEWAL_DUE: 'actionItem.alertTypes.care_plan_renewal_due',
  MANUAL_INCIDENT_REPORTED: 'actionItem.alertTypes.manual_incident_reported',
  NEW_BEHAVIOR_PRESENTED: 'actionItem.alertTypes.new_behavior_presented',
  INCIDENT_KEYWORD_DETECTED: 'actionItem.alertTypes.incident_keyword_detected',
  SHIFT_DOCUMENTATION_INCOMPLETE:
    'actionItem.alertTypes.shift_documentation_incomplete',
  SHIFT_FORM_SUBMISSION: 'actionItem.alertTypes.shift_form_submission',
  SHIFT_TIME_OVERLAP: 'actionItem.alertTypes.shift_time_overlap',
  LONG_SHIFT_CLOCK_OUT: 'actionItem.alertTypes.long_shift_clock_out',
  CLOCK_OUT_REMINDER: 'actionItem.alertTypes.clock_out_reminder',
  BLACKOUT_EXCEPTION_REQUEST:
    'actionItem.alertTypes.blackout_exception_request',
  MILEAGE_CLAIM_SUBMITTED: 'actionItem.alertTypes.mileage_claim_submitted',
  CLOCKOUT_TIME_CHANGE_REQUEST:
    'actionItem.alertTypes.clockout_time_change_request',
  TWO_TO_ONE_DISCREPANCY: 'actionItem.alertTypes.two_to_one_discrepancy',
  AI_INCIDENT_DETECTED: 'actionItem.alertTypes.ai_incident_detected'
};

export const getActionItemTypeLabel = (item: ActionItem): string => {
  if (item.alertType && ALERT_TYPE_I18N_KEYS[item.alertType]) {
    return tActionCenter(ALERT_TYPE_I18N_KEYS[item.alertType]!);
  }
  if (item.type === 'TASK') {
    return tActionCenter('actionItem.types.task');
  }
  if (item.type === 'ALERT') {
    return tActionCenter('actionItem.types.alert');
  }
  return item.type;
};

export const getActionItemPriorityLabel = (
  priority: ActionItem['priority']
): string => {
  if (!priority) return '';
  const key = priority.toLowerCase();
  return tActionCenter(`priorityOptions.${key}`, {
    defaultValue: priority.charAt(0) + priority.slice(1).toLowerCase()
  });
};

export const getActionItemStatusLabel = (
  status: ActionItem['status']
): string => {
  if (!status) return '';
  const key = status.toLowerCase();
  return tActionCenter(`statusOptions.${key}`, {
    defaultValue: status
      .split('_')
      .map((word) => word.charAt(0).toUpperCase() + word.slice(1).toLowerCase())
      .join(' ')
  });
};

export const getActionItemTypeBadgeClass = (item: ActionItem): string => {
  switch (item.alertType) {
    case 'CARE_PLAN_VERSION_UPDATED':
      return 'bg-orange-100 text-orange-700 dark:bg-orange-950/50 dark:text-orange-400';
    case 'CARE_PLAN_RENEWAL_DUE':
      return 'bg-purple-100 text-purple-700 dark:bg-purple-950/50 dark:text-purple-400';
    case 'GEO_FENCE_VIOLATION':
    case 'GEOFENCE_SUGGESTION':
    case 'MISSING_CLOCK_OUT':
    case 'LONG_SHIFT_CLOCK_OUT':
    case 'CLOCK_OUT_REMINDER':
      return 'bg-red-100 text-red-700 dark:bg-red-950/50 dark:text-red-400';
    case 'START_TIME_DEVIATION':
    case 'END_TIME_DEVIATION':
      return 'bg-yellow-100 text-yellow-800 dark:bg-yellow-950/50 dark:text-yellow-300';
    case 'MANUAL_INCIDENT_REPORTED':
    case 'INCIDENT_KEYWORD_DETECTED':
    case 'NEW_BEHAVIOR_PRESENTED':
      return 'bg-red-100 text-red-700 dark:bg-red-950/50 dark:text-red-400';
    default:
      return 'bg-orange-100 text-orange-700 dark:bg-orange-950/50 dark:text-orange-400';
  }
};
