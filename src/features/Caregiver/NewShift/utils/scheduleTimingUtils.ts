import moment from 'moment';

export const isSameCalendarDate = (a: Date, b: Date): boolean =>
  a.getFullYear() === b.getFullYear() &&
  a.getMonth() === b.getMonth() &&
  a.getDate() === b.getDate();

export const SCHEDULE_TIME_STORAGE_FORMAT = 'HH:mm';

/** Parse schedule time stored as HH:mm or legacy ISO. */
export const parseScheduleTimeValue = (
  timeValue: string
): moment.Moment | null => {
  if (!timeValue) return null;
  const hhmm = moment(timeValue, SCHEDULE_TIME_STORAGE_FORMAT, true);
  if (hhmm.isValid()) return hhmm;
  const iso = moment(timeValue);
  return iso.isValid() ? iso : null;
};

export const formatScheduleTimeValue = (timeValue: string | Date): string => {
  if (timeValue instanceof Date) {
    return moment(timeValue).format(SCHEDULE_TIME_STORAGE_FORMAT);
  }
  const parsed = parseScheduleTimeValue(timeValue);
  return parsed ? parsed.format(SCHEDULE_TIME_STORAGE_FORMAT) : '';
};

/** Combine a calendar date with a time value (HH:mm or ISO) in local time. */
export const combineScheduleDateAndTime = (
  date: Date | null,
  timeValue: string
): string => {
  if (!date || !timeValue) return '';
  const time = parseScheduleTimeValue(timeValue);
  if (!time) return '';
  return moment(date)
    .clone()
    .hour(time.hour())
    .minute(time.minute())
    .second(0)
    .millisecond(0)
    .toISOString();
};

export const isScheduleTimeOnOrAfterNow = (
  calendarDate: Date,
  time: Date,
  nowMs: number = Date.now()
): boolean => {
  const candidate = new Date(calendarDate);
  candidate.setHours(time.getHours(), time.getMinutes(), 0, 0);
  return candidate.getTime() >= nowMs;
};

export const isEndTimeValidForStart = (params: {
  startDate: Date;
  endDate: Date;
  startMs: number;
  endTime: Date;
  minOffsetMs: number;
  nowMs?: number;
}): boolean => {
  const { startDate, endDate, startMs, endTime, minOffsetMs, nowMs } = params;

  const startDay = new Date(startDate);
  startDay.setHours(0, 0, 0, 0);
  const endDay = new Date(endDate);
  endDay.setHours(0, 0, 0, 0);

  if (endDay.getTime() < startDay.getTime()) return false;

  const candidate = new Date(endDate);
  candidate.setHours(endTime.getHours(), endTime.getMinutes(), 0, 0);

  const isToday =
    endDate.getFullYear() === new Date(nowMs ?? Date.now()).getFullYear() &&
    endDate.getMonth() === new Date(nowMs ?? Date.now()).getMonth() &&
    endDate.getDate() === new Date(nowMs ?? Date.now()).getDate();

  if (isToday && candidate.getTime() < (nowMs ?? Date.now())) return false;

  if (endDay.getTime() > startDay.getTime()) return true;

  return candidate.getTime() >= startMs + minOffsetMs;
};

export const hasAnyValidEndTimeSlotForDate = (params: {
  startDate: Date;
  endDate: Date;
  startMs: number;
  minOffsetMs: number;
  intervalMinutes: number;
  nowMs?: number;
}): boolean => {
  const { startDate, endDate, startMs, minOffsetMs, intervalMinutes, nowMs } =
    params;
  const dayStart = new Date(endDate);
  dayStart.setHours(0, 0, 0, 0);

  for (let minutes = 0; minutes < 24 * 60; minutes += intervalMinutes) {
    const candidate = new Date(dayStart);
    candidate.setMinutes(minutes, 0, 0);
    if (
      isEndTimeValidForStart({
        startDate,
        endDate,
        startMs,
        endTime: candidate,
        minOffsetMs,
        nowMs
      })
    ) {
      return true;
    }
  }
  return false;
};

export const isEndDateSelectable = (params: {
  candidateDate: Date;
  startDate: Date | null;
  startMs: number | null;
  minEndDate: Date;
  minOffsetMs: number;
  intervalMinutes: number;
  endTimeValue?: string;
  nowMs?: number;
}): boolean => {
  const {
    candidateDate,
    startDate,
    startMs,
    minEndDate,
    minOffsetMs,
    intervalMinutes,
    endTimeValue,
    nowMs
  } = params;

  if (
    moment(candidateDate)
      .startOf('day')
      .isBefore(moment(minEndDate).startOf('day'))
  ) {
    return false;
  }

  if (!startDate || startMs == null) return true;

  if (endTimeValue) {
    const combined = combineScheduleDateAndTime(candidateDate, endTimeValue);
    if (!combined) return false;
    const combinedDate = new Date(combined);
    if (Number.isNaN(combinedDate.getTime())) return false;
    return isEndTimeValidForStart({
      startDate,
      endDate: candidateDate,
      startMs,
      endTime: combinedDate,
      minOffsetMs,
      nowMs
    });
  }

  return hasAnyValidEndTimeSlotForDate({
    startDate,
    endDate: candidateDate,
    startMs,
    minOffsetMs,
    intervalMinutes,
    nowMs
  });
};
