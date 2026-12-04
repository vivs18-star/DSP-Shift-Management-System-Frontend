import moment from 'moment';

import type { AllVisitsResponse } from '@api/types/visits.dto';

export const getShiftDurationHours = (
  startedAt?: string | null,
  endedAt?: string | null
): number | null => {
  if (!startedAt || !endedAt) return null;
  const start = moment(startedAt);
  const end = moment(endedAt);
  if (!start.isValid() || !end.isValid() || !end.isAfter(start)) return null;
  return Math.round(end.diff(start, 'minutes') / 60);
};

export const formatTotalHoursUsedCell = (
  shift: Partial<AllVisitsResponse>
): string => {
  const used = getShiftDurationHours(shift.startedAt, shift.endedAt);
  const patient = shift.patient as
    | { monthlyHoursAllocation?: number | null }
    | undefined;
  const allocated =
    patient?.monthlyHoursAllocation != null
      ? Number(patient.monthlyHoursAllocation)
      : null;

  if (used == null && allocated == null) return '—';
  if (allocated != null && Number.isFinite(allocated)) {
    return `${used ?? 0} / ${allocated} hrs`;
  }
  if (used != null) return `${used} hrs`;
  return '—';
};
