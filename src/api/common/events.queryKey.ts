export const EVENTS_KEYS = {
  EVENTS: 'events'
} as const;

export const eventsQueryKeyMap = {
  all: () => [EVENTS_KEYS.EVENTS] as const,
  calendar: (params: object) =>
    [EVENTS_KEYS.EVENTS, 'calendar', params] as const,
  detail: (id: string) => [EVENTS_KEYS.EVENTS, 'detail', id] as const,
  icsToken: () => [EVENTS_KEYS.EVENTS, 'ics-token'] as const
};
