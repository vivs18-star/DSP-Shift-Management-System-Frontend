import { formatElapsedSeconds } from '@helper/dateUtils';

import { useNowTick } from './useNowTick';

type ElapsedTimerProps = {
  /** Epoch ms or ISO start; null → 00:00:00 */
  startedAt: string | number | null | undefined;
  /** When set, timer freezes at this instant instead of ticking. */
  endedAt?: string | number | null;
  /** Seconds to subtract (e.g. lunch) from the displayed elapsed time. */
  deductSeconds?: number;
  /** Force ticking even when endedAt is set (rarely needed). */
  running?: boolean;
  className?: string;
};

function toMs(value: string | number | null | undefined): number | null {
  if (value == null || value === '') return null;
  const ms = typeof value === 'number' ? value : new Date(value).getTime();
  return Number.isNaN(ms) ? null : ms;
}

/**
 * Isolated HH:MM:SS display. Owns its 1s interval so New Shift does not
 * re-render the whole form every second during a running shift.
 */
const ElapsedTimer = ({
  startedAt,
  endedAt,
  deductSeconds = 0,
  running,
  className
}: ElapsedTimerProps) => {
  const startMs = toMs(startedAt);
  const endMs = toMs(endedAt);
  const shouldTick = running ?? (startMs != null && endMs == null);
  const now = useNowTick(shouldTick);

  if (startMs == null) {
    return <span className={className}>{formatElapsedSeconds(0)}</span>;
  }

  const stopMs = endMs ?? now;
  const seconds = Math.max(
    0,
    Math.floor((stopMs - startMs) / 1000) - Math.max(0, deductSeconds)
  );

  return <span className={className}>{formatElapsedSeconds(seconds)}</span>;
};

export default ElapsedTimer;

/** Seconds between start and now/end, minus deductions — for one-shot reads. */
export function computeElapsedSeconds(params: {
  startedAt: string | number | null | undefined;
  endedAt?: string | number | null;
  deductSeconds?: number;
  nowMs?: number;
}): number {
  const startMs = toMs(params.startedAt);
  if (startMs == null) return 0;
  const endMs = toMs(params.endedAt);
  const stopMs = endMs ?? params.nowMs ?? Date.now();
  return Math.max(
    0,
    Math.floor((stopMs - startMs) / 1000) -
      Math.max(0, params.deductSeconds ?? 0)
  );
}
