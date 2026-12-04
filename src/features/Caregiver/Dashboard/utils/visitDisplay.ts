import { combineName } from '@helper/index';

import type { MyShiftVisit } from '@features/Caregiver/MyShift/myShiftHubTypes';

export const getVisitClientName = (visit?: MyShiftVisit | null) => {
  if (!visit) return '';
  const direct = visit.clientName?.trim();
  if (direct) return direct;
  return combineName({
    names: [visit.patient?.firstName, visit.patient?.lastName]
  });
};

export const getVisitScheduledStart = (visit: MyShiftVisit) =>
  visit.scheduledStartAt || visit.startedAt;

export const getVisitScheduledEnd = (visit: MyShiftVisit) =>
  visit.scheduledEndAt || visit.endedAt;
