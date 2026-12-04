import { useEffect, useMemo, useState } from 'react';

import {
  getCarePlanRenewalScheduleHint,
  getServerLocalNow,
  formatServerLocalTime,
  type ServerTimeMeta
} from '@helper/carePlanRenewalSchedule';

export function useServerLocalClock(
  serverTimeMeta: ServerTimeMeta | undefined,
  clientFetchedAtMs: number | undefined
) {
  const [tick, setTick] = useState(0);

  useEffect(() => {
    if (!serverTimeMeta || !clientFetchedAtMs) return;
    const id = window.setInterval(() => setTick((t) => t + 1), 1000);
    return () => window.clearInterval(id);
  }, [serverTimeMeta, clientFetchedAtMs]);

  return useMemo(() => {
    if (!serverTimeMeta || !clientFetchedAtMs) {
      return null;
    }
    void tick;
    return getServerLocalNow(serverTimeMeta, clientFetchedAtMs);
  }, [serverTimeMeta, clientFetchedAtMs, tick]);
}

export function useCarePlanRenewalScheduleHint(
  checkTime: string | undefined,
  serverTimeMeta: ServerTimeMeta | undefined,
  clientFetchedAtMs: number | undefined
) {
  const serverNow = useServerLocalClock(serverTimeMeta, clientFetchedAtMs);

  return useMemo(() => {
    if (!serverNow) return null;
    return {
      serverNowLabel: formatServerLocalTime(serverNow),
      scheduleHint: getCarePlanRenewalScheduleHint(checkTime, serverNow)
    };
  }, [checkTime, serverNow]);
}
