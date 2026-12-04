import { SHIFT_STATUS } from '@constant/index';
import { resolveActiveVisit } from '@features/Caregiver/CurrentShift/currentShiftUtils';
import { describe, expect, it } from 'vitest';

import { getDspClockInError } from './dspClockInPolicy';

import type { MyShiftVisit } from '@features/Caregiver/MyShift/myShiftHubTypes';

function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const STATUSES = [
  SHIFT_STATUS.RUNNING,
  SHIFT_STATUS.PENDING_CLOCKIN,
  SHIFT_STATUS.COMPLETED,
  SHIFT_STATUS.CANCELLED,
  SHIFT_STATUS.DRAFT
];
const CLIENTS = ['A', 'B', 'C', 'D'];

type Row = {
  id?: string;
  tempId?: string;
  clientId: string;
  status: string;
  endedAt: string | null;
  startedAt: string;
};

function randomVisits(rand: () => number): Row[] {
  const count = Math.floor(rand() * 5);
  return Array.from({ length: count }, (_, i) => {
    const status = STATUSES[Math.floor(rand() * STATUSES.length)];
    const ended =
      status === SHIFT_STATUS.COMPLETED || status === SHIFT_STATUS.CANCELLED
        ? rand() < 0.9
        : rand() < 0.1;
    const useTemp = rand() < 0.2;
    return {
      ...(useTemp
        ? { tempId: String(100 + i) }
        : { id: `0000000${i}-aaaa-4bbb-8ccc-dddddddddddd` }),
      clientId: CLIENTS[Math.floor(rand() * CLIENTS.length)],
      status,
      endedAt: ended ? new Date(2026, 0, 1, 10).toISOString() : null,
      startedAt: new Date(2026, 0, 1, 8, i).toISOString()
    };
  });
}

function expectedGate(
  visits: Row[],
  allowOneToTwo: boolean,
  clientId: string,
  excludeId?: string
): 'dup' | 'limit' | null {
  const open = visits.filter(
    (v) =>
      !v.endedAt &&
      (v.status === SHIFT_STATUS.RUNNING ||
        v.status === SHIFT_STATUS.PENDING_CLOCKIN) &&
      (v.id ?? v.tempId) !== excludeId
  );
  if (open.some((v) => v.clientId === clientId)) return 'dup';
  if (open.length >= (allowOneToTwo ? 2 : 1)) return 'limit';
  return null;
}

describe('DSP clock-in gate (randomized)', () => {
  it('matches the ticket rules across 10,000 random visit sets', () => {
    const rand = rng(1234);
    for (let i = 0; i < 10_000; i++) {
      const visits = randomVisits(rand);
      const allow = rand() < 0.5;
      const clientId = CLIENTS[Math.floor(rand() * CLIENTS.length)];
      const exclude =
        visits.length && rand() < 0.3
          ? (visits[0].id ?? visits[0].tempId)
          : undefined;
      const error = getDspClockInError(visits, allow, clientId, exclude);
      const expected = expectedGate(visits, allow, clientId, exclude);
      const context = JSON.stringify({ visits, allow, clientId, exclude });
      if (expected === null) expect(error, context).toBeNull();
      if (expected === 'dup')
        expect(error, context).toContain(
          'already an open shift for this client'
        );
      if (expected === 'limit')
        expect(error, context).toContain(
          allow ? 'two open client shifts' : 'Allow 1 to 2 Care'
        );
    }
  });
});

describe('Current Shift visit selection (randomized)', () => {
  it('always lands on an open running visit and honours the requested one', () => {
    const rand = rng(99);
    for (let i = 0; i < 10_000; i++) {
      const visits = randomVisits(rand) as unknown as MyShiftVisit[];
      const running = visits.filter(
        (v) => v.status === SHIFT_STATUS.RUNNING && !v.endedAt
      );
      const pickRequested = rand();
      const requested =
        pickRequested < 0.4 && visits.length
          ? String(
              visits[Math.floor(rand() * visits.length)].id ??
                visits[Math.floor(rand() * visits.length)].tempId
            )
          : pickRequested < 0.6
            ? 'missing'
            : null;
      const chosen = resolveActiveVisit(visits, requested);
      const context = JSON.stringify({ visits, requested });
      const requestedRunning = running.find(
        (v) => String(v.id ?? v.tempId) === requested
      );
      // Without an exact match, only server-synced (UUID) shifts are a
      // fallback: newest running first, else newest queued.
      const newest = (rows: MyShiftVisit[]) =>
        [...rows].sort(
          (a, b) =>
            new Date(b.startedAt!).getTime() - new Date(a.startedAt!).getTime()
        )[0];
      const syncedRunning = running.filter((v) => v.id != null);
      const syncedQueued = visits.filter(
        (v) =>
          v.id != null &&
          v.status === SHIFT_STATUS.PENDING_CLOCKIN &&
          !v.endedAt
      );
      if (requestedRunning) {
        expect(chosen, context).toBe(requestedRunning);
      } else if (syncedRunning.length) {
        expect(chosen, context).toBe(newest(syncedRunning));
      } else if (syncedQueued.length) {
        expect(chosen, context).toBe(newest(syncedQueued));
      } else {
        expect(chosen, context).toBeUndefined();
      }
      if (chosen) expect(chosen.endedAt, context).toBeFalsy();
    }
  });
});
