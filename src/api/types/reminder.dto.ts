export type ReminderOccurrenceType = 'SHIFT_START' | 'SHIFT_END' | 'INTERVAL';

export interface ReminderDTO {
  id: string;
  orgId: string;
  title: string;
  body: string;
  isRequired: boolean;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface ReminderWriteDTO {
  title: string;
  body: string;
  isRequired: boolean;
}

export interface ClientReminderAssignmentInput {
  reminderId: string;
  beginningOfShift: boolean;
  endOfShift: boolean;
  intervalHours?: number | null;
}

export interface ClientReminderAssignmentDTO extends ClientReminderAssignmentInput {
  id: string;
  orgId: string;
  clientId: string;
  reminder?: ReminderDTO;
  createdAt: string;
  updatedAt: string;
}

export interface DueReminderDTO {
  assignmentId: string;
  reminderId: string;
  title: string;
  body: string;
  isRequired: boolean;
  occurrenceType: ReminderOccurrenceType;
  occurrenceKey: string;
}

export interface DueRemindersParams {
  visitId: string;
  eventType: ReminderOccurrenceType;
  elapsedHours?: number;
}

export interface AcknowledgeReminderPayload {
  assignmentId: string;
  visitId: string;
  occurrenceType: ReminderOccurrenceType;
  occurrenceKey: string;
}
