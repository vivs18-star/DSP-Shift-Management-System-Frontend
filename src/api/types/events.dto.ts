export type CalendarViewMode = 'month' | 'week' | 'list';

export interface EventCreatorDTO {
  id: string;
  firstName: string;
  lastName: string;
}

export interface EventTargetDTO {
  id: string;
  eventId: string;
  targetType: 'USER' | 'ROLE' | 'GROUP';
  targetId: string;
}

export interface CalendarEventItemDTO {
  id: string;
  title: string;
  description: string | null;
  startsAt: string;
  endsAt: string;
  isAllDay: boolean;
  location: string | null;
  reminder1Minutes: number | null;
  reminder2Minutes: number | null;
  targetAllUsers: boolean;
  announcementId: string | null;
  createdBy: string | null;
  creator: EventCreatorDTO | null;
  occurrenceDate: string;
  start: string;
  end: string;
}

export interface EventDetailDTO extends CalendarEventItemDTO {
  targets: EventTargetDTO[];
  userIds: string[];
  roleIds: string[];
  groupIds: string[];
  createdAt: string;
  updatedAt: string;
}

export interface CreateEventPayload {
  title: string;
  description?: string;
  startsAt: string;
  endsAt: string;
  isAllDay?: boolean;
  location?: string;
  reminder1Minutes?: number | null;
  reminder2Minutes?: number | null;
  targetAllUsers?: boolean;
  userIds?: string[];
  roleIds?: string[];
  groupIds?: string[];
  announcementId?: string;
}

export type UpdateEventPayload = Partial<CreateEventPayload>;

export interface LinkedEventPayload {
  title: string;
  description?: string;
  startsAt: string;
  endsAt: string;
  isAllDay?: boolean;
  location?: string;
  reminder1Minutes?: number | null;
  reminder2Minutes?: number | null;
}

export interface EventsCalendarParams {
  start: string;
  end: string;
  userId?: string;
}

export interface EventIcsTokenDTO {
  token: string;
  createdAt: string;
  path: string;
}
