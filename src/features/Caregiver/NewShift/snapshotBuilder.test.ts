import { describe, expect, it } from 'vitest';

import {
  buildShiftSnapshotAsync,
  isDueAtClockIn,
  sameIsoWeek,
  type CarePlanLabelForSnapshot
} from './snapshotBuilder';

const CLIENT_ID = '11111111-1111-4111-8111-111111111111';
const VISIT_ID = '22222222-2222-4222-8222-222222222222';
const LABEL_ID = '33333333-3333-4333-8333-333333333333';

const dailyLabel: CarePlanLabelForSnapshot = {
  id: LABEL_ID,
  label: 'Medication PCM 500 MG',
  actionable: true,
  frequencyKind: 'DAILY',
  commentRequired: true
};

function build(params: {
  now: Date;
  priorItems: {
    sourceLabelKey: string;
    status: string;
    completedAt: string | null;
    comment?: string | null;
  }[];
}) {
  return buildShiftSnapshotAsync({
    visitId: VISIT_ID,
    clientId: CLIENT_ID,
    carePlanLabels: [dailyLabel],
    priorItems: params.priorItems,
    sourceCarePlanVersion: '1',
    now: params.now,
    timeZone: 'UTC'
  });
}

describe('buildShiftSnapshotAsync', () => {
  it('carries a not-due daily label forward without the prior comment', async () => {
    const { items } = await build({
      now: new Date('2026-07-30T18:00:00.000Z'),
      priorItems: [
        {
          sourceLabelKey: LABEL_ID,
          status: 'COMPLETED',
          completedAt: '2026-07-30T06:33:00.000Z',
          comment: '1. Take meds 2. Have a walk'
        }
      ]
    });

    expect(items).toHaveLength(1);
    expect(items[0].status).toBe('COMPLETED');
    expect(items[0].comment).toBeNull();
  });

  it('keeps the prior completion time so frequency math stays correct', async () => {
    const { items } = await build({
      now: new Date('2026-07-30T18:00:00.000Z'),
      priorItems: [
        {
          sourceLabelKey: LABEL_ID,
          status: 'COMPLETED',
          completedAt: '2026-07-30T06:33:00.000Z',
          comment: 'prior text'
        }
      ]
    });

    expect(items[0].completedAt).toBe('2026-07-30T06:33:00.000Z');
  });

  it('leaves commentRequired false on a carried-forward row so clock-out is not blocked', async () => {
    const { items } = await build({
      now: new Date('2026-07-30T18:00:00.000Z'),
      priorItems: [
        {
          sourceLabelKey: LABEL_ID,
          status: 'COMPLETED',
          completedAt: '2026-07-30T06:33:00.000Z',
          comment: 'prior text'
        }
      ]
    });

    expect(items[0].commentRequired).toBe(false);
  });

  it('builds a pending row with the configured commentRequired when the label is due', async () => {
    const { items } = await build({
      now: new Date('2026-07-30T18:00:00.000Z'),
      priorItems: []
    });

    expect(items[0].status).toBe('PENDING');
    expect(items[0].commentRequired).toBe(true);
    expect(items[0].comment).toBeUndefined();
  });
});

describe('isDueAtClockIn structured timing', () => {
  const base: CarePlanLabelForSnapshot = {
    id: LABEL_ID,
    label: 'Change bed linen',
    actionable: true
  };
  const done = (completedAt: string) => [
    { sourceLabelKey: LABEL_ID, status: 'COMPLETED', completedAt }
  ];

  it('is always due at shift start / end', () => {
    for (const frequencyKind of ['AT_SHIFT_START', 'AT_SHIFT_END'] as const) {
      expect(
        isDueAtClockIn(
          { ...base, frequencyKind },
          done('2026-07-30T06:00:00.000Z'),
          new Date('2026-07-30T18:00:00.000Z'),
          'UTC'
        )
      ).toBe(true);
    }
  });

  it('waits intervalDays after the last completion for EVERY_X_DAYS', () => {
    const label = {
      ...base,
      frequencyKind: 'EVERY_X_DAYS' as const,
      intervalDays: 3
    };
    const prior = done('2026-07-27T20:00:00.000Z');
    expect(
      isDueAtClockIn(label, prior, new Date('2026-07-29T08:00:00.000Z'), 'UTC')
    ).toBe(false);
    expect(
      isDueAtClockIn(label, prior, new Date('2026-07-30T08:00:00.000Z'), 'UTC')
    ).toBe(true);
    expect(
      isDueAtClockIn(label, [], new Date('2026-07-29T08:00:00.000Z'), 'UTC')
    ).toBe(true);
  });

  it('is due only on the chosen weekday for WEEKLY with dayOfWeek', () => {
    const label = {
      ...base,
      frequencyKind: 'WEEKLY' as const,
      dayOfWeek: 1
    };
    // 2026-07-27 is a Monday, 2026-07-28 a Tuesday.
    expect(
      isDueAtClockIn(label, [], new Date('2026-07-27T12:00:00.000Z'), 'UTC')
    ).toBe(true);
    expect(
      isDueAtClockIn(label, [], new Date('2026-07-28T12:00:00.000Z'), 'UTC')
    ).toBe(false);
    expect(
      isDueAtClockIn(
        label,
        done('2026-07-27T08:00:00.000Z'),
        new Date('2026-07-27T12:00:00.000Z'),
        'UTC'
      )
    ).toBe(false);
  });

  it('copies the timing settings onto snapshot items', async () => {
    const { items } = await buildShiftSnapshotAsync({
      visitId: VISIT_ID,
      clientId: CLIENT_ID,
      carePlanLabels: [
        {
          ...base,
          frequencyKind: 'EVERY_X_DAYS',
          intervalDays: 4,
          dayOfWeek: 2
        }
      ],
      priorItems: [],
      sourceCarePlanVersion: '1',
      now: new Date('2026-07-30T18:00:00.000Z'),
      timeZone: 'UTC'
    });
    expect(items[0]).toMatchObject({
      frequencyKind: 'EVERY_X_DAYS',
      intervalDays: 4
    });
    expect(items[0]).not.toHaveProperty('dayOfWeek');
  });
});

describe('sameIsoWeek', () => {
  it('keeps Monday evening in the same week as Monday morning (not UTC next day)', () => {
    // Monday 2026-07-27 20:00 America/Los_Angeles = Tuesday 03:00 UTC
    const mondayEveningPt = new Date('2026-07-28T03:00:00.000Z');
    const mondayMorningPt = '2026-07-27T16:00:00.000Z'; // Monday 09:00 PT

    expect(
      sameIsoWeek(mondayMorningPt, mondayEveningPt, 'America/Los_Angeles')
    ).toBe(true);
  });

  it('treats next Monday as a different week', () => {
    const thisMonday = '2026-07-27T16:00:00.000Z';
    const nextMonday = new Date('2026-08-03T16:00:00.000Z');

    expect(sameIsoWeek(thisMonday, nextMonday, 'America/Los_Angeles')).toBe(
      false
    );
  });
});
