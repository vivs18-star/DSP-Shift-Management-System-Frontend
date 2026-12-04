export const APP_BASE_URL = import.meta.env.VITE_APP_BASE_URL;
export const BASE_URL = import.meta.env.VITE_BASE_URL;

/** Optional absolute override from deploy env (e.g. CloudFront training URL). */
const CONFIGURED_DSP_TUTORIAL_URL = String(
  import.meta.env.VITE_DSP_TUTORIAL_URL ?? ''
).trim();

/**
 * DSP tutorial / walkthrough URL for header + copy-link.
 * Uses `VITE_DSP_TUTORIAL_URL` when set; otherwise same-origin `/training/dsp`.
 * Always includes `mode=full` so Open Tutorial starts the walkthrough
 * (bare `/training/dsp` would otherwise redirect away).
 */
export const getDspTutorialUrl = (): string => {
  const origin = typeof window !== 'undefined' ? window.location.origin : '';
  const raw = CONFIGURED_DSP_TUTORIAL_URL || `${origin}/training/dsp`;

  try {
    const url = new URL(raw, origin || 'http://localhost');
    if (!url.searchParams.get('mode')) {
      url.searchParams.set('mode', 'full');
    }
    return url.toString();
  } catch {
    return raw.includes('?') ? `${raw}&mode=full` : `${raw}?mode=full`;
  }
};

/** @deprecated Prefer `getDspTutorialUrl()` — may be empty when env is unset. */
export const DSP_TUTORIAL_URL = CONFIGURED_DSP_TUTORIAL_URL || undefined;

export const FIELD_TYPE = {
  DATE_RANGE: 'dateRange',
  SELECT: 'select',
  TEXT: 'text',
  NUMBER: 'number',
  ASYNC_SELECT: 'asyncSelect',
  NUMBER_RANGE: 'numberRange'
} as const;

export const AuthProvider = {
  EMAIL: 'EMAIL',
  GOOGLE: 'GOOGLE',
  FACEBOOK: 'FACEBOOK',
  GITHUB: 'GITHUB',
  TWITTER: 'TWITTER'
};

/** Rows per page for admin list/grid screens that share server pagination (grid view uses this fixed size). */
export const GRID_VIEW_PAGE_SIZE = 10;

export const DeviceType = {
  MOBILE: 'mobile',
  MOBILE_HORIZONTAL: 'mobilehorizontal',
  TABLET: 'tablet',
  TABLET_BIGGER: 'tabletbigger',
  DESKTOP: 'desktop'
};

export const USER_STATUS = {
  ACTIVE: 'ACTIVE',
  INACTIVE: 'INACTIVE',
  INVITED: 'INVITED'
};

export const SERVICE_TYPE = {
  wellness_check: 'Wellness Check',
  post_visit_care_check: 'Post-Visit Care Check',
  symptom_tracking: 'Symptom Tracking',
  daily_health_status_check: 'Daily Health Status Check',
  mental_wellness: 'Mental Wellness'
};

export const DATA_RETENTION_OPTIONS = [
  { value: 7, label: '7 Years (Default)' },
  { value: 5, label: '5 Years' },
  { value: 3, label: '3 Years' },
  { value: 1, label: '1 Year' }
];

export const COMPLETED_SHIFTS_LOCK_UNITS = [
  { value: 'MINUTES', label: 'Minutes' },
  { value: 'HOURS', label: 'Hours' },
  { value: 'DAYS', label: 'Days' }
] as const;

export type CompletedShiftsLockUnit =
  (typeof COMPLETED_SHIFTS_LOCK_UNITS)[number]['value'];

export const GEOFENCE_DISTANCE_UNITS = [
  { value: 'MILES', label: 'Miles' },
  { value: 'FEET', label: 'Feet' }
] as const;

export type GeofenceDistanceUnit =
  (typeof GEOFENCE_DISTANCE_UNITS)[number]['value'];

/** @deprecated Use GEOFENCE_DISTANCE_UNITS */
export const CLOCK_OUT_REMINDER_DISTANCE_UNITS = GEOFENCE_DISTANCE_UNITS;

/** @deprecated Use GeofenceDistanceUnit */
export type ClockOutReminderDistanceUnit = GeofenceDistanceUnit;

export const SHIFT_LOG_STATE = {
  INITIAL: 'INITIAL',
  START: 'START',
  ONGOING: 'ONGOING',
  END: 'END',
  LUNCH_START: 'LUNCH_START',
  LUNCH_END: 'LUNCH_END',
  BREAK_START: 'BREAK_START',
  BREAK_END: 'BREAK_END',
  ADMIN_START: 'ADMIN_START',
  ADMIN_END: 'ADMIN_END',
  DRAFT: 'DRAFT',
  SUBMITTED: 'SUBMITTED'
} as const;

export const NOTIFICATION_STATUS = {
  READ: 'READ',
  UNREAD: 'UNREAD'
} as const;

export const NOTIFICATION_EVENTS = {
  GEOFENCE_ALERT: 'GEOFENCE_ALERT',
  SHIFT_RUNNING_REMINDER: 'SHIFT_RUNNING_REMINDER',
  /** Matches backend NotificatinEvent.SHIFT_IS_RUNNING */
  SHIFT_IS_RUNNING: 'SHIFT_IS_RUNNING',
  /** Matches backend NotificatinEvent.LONG_SHIFT_CLOCK_OUT */
  LONG_SHIFT_CLOCK_OUT: 'LONG_SHIFT_CLOCK_OUT',
  /** Matches backend NotificatinEvent.CLOCK_OUT_REMINDER */
  CLOCK_OUT_REMINDER: 'CLOCK_OUT_REMINDER',
  /** Matches backend NotificatinEvent.WORKFLOW_NOTIFICATION */
  WORKFLOW_NOTIFICATION: 'WORKFLOW_NOTIFICATION',
  /** Matches backend NotificatinEvent.CARE_PLAN_VERSION_UPDATED */
  CARE_PLAN_VERSION_UPDATED: 'CARE_PLAN_VERSION_UPDATED',
  CLIENT_CARE_CHANGE_ACK_REQUIRED: 'CLIENT_CARE_CHANGE_ACK_REQUIRED',
  /** Matches backend NotificatinEvent.CARE_PLAN_RENEWAL_DUE */
  CARE_PLAN_RENEWAL_DUE: 'CARE_PLAN_RENEWAL_DUE',
  /** Matches backend NotificatinEvent.SUPPORT_TICKET_UPDATE */
  SUPPORT_TICKET_UPDATE: 'SUPPORT_TICKET_UPDATE',
  /** Matches backend NotificatinEvent.CLIENT_CHECKLIST_READY */
  CLIENT_CHECKLIST_READY: 'CLIENT_CHECKLIST_READY',
  /** Matches backend NotificatinEvent.ACTION_CENTER_UPDATE */
  ACTION_CENTER_UPDATE: 'ACTION_CENTER_UPDATE',
  /** Matches backend NotificatinEvent.CLIENT_ASSIGNED */
  CLIENT_ASSIGNED: 'CLIENT_ASSIGNED',
  /** Matches backend NotificatinEvent.SHIFT_TIME_OVERLAP */
  SHIFT_TIME_OVERLAP: 'SHIFT_TIME_OVERLAP',
  /** Matches backend NotificatinEvent.SHIFT_HANDOFF_AVAILABLE */
  SHIFT_HANDOFF_AVAILABLE: 'SHIFT_HANDOFF_AVAILABLE',
  /** Matches backend NotificatinEvent.TWO_TO_ONE_CONFIRM_REQUEST */
  TWO_TO_ONE_CONFIRM_REQUEST: 'TWO_TO_ONE_CONFIRM_REQUEST',
  /** Matches backend NotificatinEvent.TWO_TO_ONE_DISCREPANCY */
  TWO_TO_ONE_DISCREPANCY: 'TWO_TO_ONE_DISCREPANCY',
  /** Matches backend NotificatinEvent.TWO_TO_ONE_STILL_CLOCKED_IN */
  TWO_TO_ONE_STILL_CLOCKED_IN: 'TWO_TO_ONE_STILL_CLOCKED_IN',
  /** Matches backend NotificatinEvent.TASK_LIFECYCLE */
  TASK_LIFECYCLE: 'TASK_LIFECYCLE',
  /** Matches backend NotificatinEvent.FORM_ASSIGNED */
  FORM_ASSIGNED: 'FORM_ASSIGNED',
  /** Matches backend NotificatinEvent.REMAINING_HOURS_ALERT */
  REMAINING_HOURS_ALERT: 'REMAINING_HOURS_ALERT'
} as const;

export const SHIFT_STATUS = {
  RUNNING: 'RUNNING',
  DRAFT: 'DRAFT',
  COMPLETED: 'COMPLETED',
  APPROVED: 'APPROVED',
  REJECTED: 'REJECTED',
  CANCELLED: 'CANCELLED',
  IN_REVIEW: 'IN_REVIEW',
  PENDING_CLOCKIN: 'PENDING_CLOCKIN',
  SCHEDULED: 'SCHEDULED'
};

export const SYSTEM_CONFIG_CATEGORY = {
  DSP_TYPE: 'DSP_TYPE',
  CARE_PLAN_OPTION: 'CARE_PLAN_OPTION',
  CARE_PLAN_CATEGORY: 'CARE_PLAN_CATEGORY',
  CC_TYPE: 'CC_TYPE',
  CLIENT_STATUS: 'CLIENT_STATUS',
  DSP_STATUS: 'DSP_STATUS',
  SCHOOL: 'SCHOOL',
  CARE_EMPLOYMENT_TYPE: 'CARE_EMPLOYMENT_TYPE',
  CARE_MILES: 'CARE_MILES',
  CARE_EMERGENCY_DISTANCE: 'CARE_EMERGENCY_DISTANCE',
  CARE_TIME_RANGE: 'CARE_TIME_RANGE',
  CARE_NOT_WILLING: 'CARE_NOT_WILLING',
  CARE_NURSE_SKILL: 'CARE_NURSE_SKILL',
  CARE_OIS_LEVEL: 'CARE_OIS_LEVEL',
  CARE_LANGUAGE: 'CARE_LANGUAGE',
  CARE_SPECIALIZATION: 'CARE_SPECIALIZATION'
};
export const LIMIT_COUNT = {
  CHAT_MESSAGES: 20,
  CHAT_LIST_PAGE: 5,
  USERS_LIST_ON_CHAT: 8
} as const;

export const SCHEDULE_TIME_INTERVAL = 15;

/** Above center toasts (10200) — required ack modals must stay on top. */
export const CAPTIVE_ACK_MODAL_Z_CLASS = 'z-[10350]';
