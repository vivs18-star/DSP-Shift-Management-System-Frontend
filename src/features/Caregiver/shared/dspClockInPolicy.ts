import { SHIFT_STATUS } from '@constant/index';

type OpenVisit = {
  id?: string | number;
  tempId?: string | number;
  clientId?: string;
  status?: string;
  endedAt?: string | null;
};

/** The local gate mirrors the server, including offline and queued visits. */
export function getDspClockInError(
  visits: OpenVisit[],
  allowOneToTwoCare: boolean,
  clientId?: string,
  excludeVisitId?: string
): string | null {
  const open = visits.filter(
    (visit) =>
      !visit.endedAt &&
      (visit.status === SHIFT_STATUS.RUNNING ||
        visit.status === SHIFT_STATUS.PENDING_CLOCKIN) &&
      (!excludeVisitId ||
        String(visit.id ?? visit.tempId ?? '') !== excludeVisitId)
  );
  if (clientId && open.some((visit) => visit.clientId === clientId)) {
    return 'There is already an open shift for this client. Please clock out from that shift first.';
  }
  if (open.length >= (allowOneToTwoCare ? 2 : 1)) {
    return allowOneToTwoCare
      ? 'You already have two open client shifts. Clock out of one before starting another.'
      : 'You already have an open shift. Allow 1 to 2 Care must be enabled by an admin to clock into a second client.';
  }
  return null;
}
