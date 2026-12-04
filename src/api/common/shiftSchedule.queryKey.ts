export const SHIFT_SCHEDULE_KEYS = {
  SHIFT_SCHEDULE: 'shift-schedule'
} as const;

export const shiftScheduleQueryKeyMap = {
  all: () => [SHIFT_SCHEDULE_KEYS.SHIFT_SCHEDULE] as const,
  list: (filters?: object) =>
    [SHIFT_SCHEDULE_KEYS.SHIFT_SCHEDULE, 'list', filters ?? {}] as const,
  calendar: (params: object) =>
    [SHIFT_SCHEDULE_KEYS.SHIFT_SCHEDULE, 'calendar', params] as const,
  detail: (id: string) =>
    [SHIFT_SCHEDULE_KEYS.SHIFT_SCHEDULE, 'detail', id] as const
};
