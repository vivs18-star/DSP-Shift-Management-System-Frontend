import {
  combineScheduleDateAndTime,
  formatScheduleTimeValue
} from '@features/Caregiver/NewShift/utils/scheduleTimingUtils';
import moment from 'moment';

const STORAGE_KEY = 'new-shift-schedule-draft';
const DATE_STORAGE_FORMAT = 'YYYY-MM-DD';

export type ScheduleDraft = {
  schedStartDate: string | null;
  schedStartTime: string;
  schedEndDate: string | null;
  schedEndTime: string;
};

const formatDateOnly = (date: Date): string =>
  moment(date).format(DATE_STORAGE_FORMAT);

const parseDateOnly = (value: string): Date | null => {
  const parsed = moment(value, DATE_STORAGE_FORMAT, true);
  if (!parsed.isValid()) return null;
  return new Date(parsed.year(), parsed.month(), parsed.date());
};

export const readScheduleDraft = (): ScheduleDraft | null => {
  try {
    const raw = sessionStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as ScheduleDraft;
    if (!parsed || typeof parsed !== 'object') return null;
    return parsed;
  } catch {
    return null;
  }
};

export const writeScheduleDraft = (draft: ScheduleDraft): void => {
  const hasAnyValue =
    draft.schedStartDate ||
    draft.schedStartTime ||
    draft.schedEndDate ||
    draft.schedEndTime;
  if (!hasAnyValue) return;

  try {
    sessionStorage.setItem(STORAGE_KEY, JSON.stringify(draft));
  } catch {
    /* sessionStorage may be unavailable */
  }
};

export const clearScheduleDraft = (): void => {
  try {
    sessionStorage.removeItem(STORAGE_KEY);
  } catch {
    /* sessionStorage may be unavailable */
  }
};

export type ApplyScheduleDraftParams = {
  draft: ScheduleDraft;
  setSchedStartDate: (date: Date | null) => void;
  setSchedStartTime: (time: string) => void;
  setSchedEndDate: (date: Date | null) => void;
  setSchedEndTime: (time: string) => void;
  setScheduledStartAt: (iso: string) => void;
  setScheduledEndAt: (iso: string) => void;
};

export const applyScheduleDraft = ({
  draft,
  setSchedStartDate,
  setSchedStartTime,
  setSchedEndDate,
  setSchedEndTime,
  setScheduledStartAt,
  setScheduledEndAt
}: ApplyScheduleDraftParams): void => {
  if (draft.schedStartDate) {
    const startDate = parseDateOnly(draft.schedStartDate);
    if (startDate) {
      setSchedStartDate(startDate);
      setSchedStartTime(draft.schedStartTime ?? '');
      const startIso = combineScheduleDateAndTime(
        startDate,
        draft.schedStartTime ?? ''
      );
      if (startIso) setScheduledStartAt(startIso);
    }
  }

  if (draft.schedEndDate) {
    const endDate = parseDateOnly(draft.schedEndDate);
    if (endDate) {
      setSchedEndDate(endDate);
      setSchedEndTime(draft.schedEndTime ?? '');
      const endIso = combineScheduleDateAndTime(
        endDate,
        draft.schedEndTime ?? ''
      );
      if (endIso) setScheduledEndAt(endIso);
    }
  }
};

export const buildScheduleDraft = (params: {
  schedStartDate: Date | null;
  schedStartTime: string;
  schedEndDate: Date | null;
  schedEndTime: string;
}): ScheduleDraft => ({
  schedStartDate: params.schedStartDate
    ? formatDateOnly(params.schedStartDate)
    : null,
  schedStartTime: params.schedStartTime,
  schedEndDate: params.schedEndDate
    ? formatDateOnly(params.schedEndDate)
    : null,
  schedEndTime: params.schedEndTime
});

/** Restore scheduled start/end from ISO strings (edit-mode hydration). */
export const hydrateScheduleFromIso = (params: {
  scheduledStartAt?: string;
  scheduledEndAt?: string;
  setSchedStartDate: (date: Date | null) => void;
  setSchedStartTime: (time: string) => void;
  setSchedEndDate: (date: Date | null) => void;
  setSchedEndTime: (time: string) => void;
}): void => {
  const { scheduledStartAt, scheduledEndAt } = params;
  if (scheduledStartAt) {
    const d = new Date(scheduledStartAt);
    if (!Number.isNaN(d.getTime())) {
      params.setSchedStartDate(
        new Date(d.getFullYear(), d.getMonth(), d.getDate())
      );
      params.setSchedStartTime(formatScheduleTimeValue(d));
    }
  }
  if (scheduledEndAt) {
    const d = new Date(scheduledEndAt);
    if (!Number.isNaN(d.getTime())) {
      params.setSchedEndDate(
        new Date(d.getFullYear(), d.getMonth(), d.getDate())
      );
      params.setSchedEndTime(formatScheduleTimeValue(d));
    }
  }
};
