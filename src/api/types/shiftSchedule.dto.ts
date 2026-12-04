export type ShiftScheduleFrequency =
  | 'WEEKLY'
  | 'BIWEEKLY'
  | 'DAILY'
  | 'EVERY_N_DAYS';

export interface ShiftScheduleRecurrence {
  frequency: ShiftScheduleFrequency;
  interval: number;
  daysOfWeek?: number[];
  startDate: string;
  endDate: string;
}

export interface ScheduleSlotPayload {
  dspId: string;
  slotOrder: 1 | 2;
}

export interface CreateShiftSchedulePayload {
  clientId: string;
  slots: ScheduleSlotPayload[];
  startTime: string;
  endTime: string;
  recurrence: ShiftScheduleRecurrence;
  serviceType?: string;
  notes?: string;
}

export interface UpdateShiftSchedulePayload {
  slots: ScheduleSlotPayload[];
  startTime: string;
  endTime: string;
  recurrence: ShiftScheduleRecurrence;
  serviceType?: string;
  notes?: string;
}

export interface RescheduleShiftOccurrencePayload {
  occurrenceDate: string;
  slots: ScheduleSlotPayload[];
  startTime: string;
  endTime: string;
  notes?: string;
}

export type ShiftEditScope = 'single' | 'series';

export interface ShiftScheduleSlotDTO {
  id: string;
  dspId: string;
  slotOrder: number;
  dsp?: { id: string; firstName: string; lastName: string };
}

export interface ShiftScheduleDTO {
  id: string;
  orgId: string;
  clientId: string;
  startTime: string;
  endTime: string;
  recurrence: ShiftScheduleRecurrence;
  serviceType?: string | null;
  notes?: string | null;
  status: string;
  slots: ShiftScheduleSlotDTO[];
  client?: {
    id: string;
    firstName: string;
    lastName: string;
    allowTwoToOneCare?: boolean;
  };
}

export interface CalendarEventSlotDTO {
  visitId: string;
  dspId: string;
  dspName: string;
  slotOrder: number;
  status: string;
}

export interface CalendarEventDTO {
  id: string;
  scheduleId: string;
  occurrenceDate: string;
  clientId: string;
  clientName: string;
  start?: string;
  end?: string;
  isTwoToOne: boolean;
  slots: CalendarEventSlotDTO[];
}

export interface CreateScheduleExceptionPayload {
  occurrenceDate: string;
  type: 'SKIP' | 'RESCHEDULE';
  newStartAt?: string;
  newEndAt?: string;
  reason?: string;
}

export interface CancelMultipleShiftOccurrenceItemPayload {
  scheduleId: string;
  occurrenceDate: string;
  reason?: string;
}

export type CalendarViewMode = 'month' | 'week' | 'list';
