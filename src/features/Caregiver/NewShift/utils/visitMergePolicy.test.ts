import { describe, expect, it } from 'vitest';

import type { NewShiftSchemaType } from '@/types';

import { mergeServerVisitIntoLocal } from './visitMergePolicy';

const baseVisit = (
  overrides: Partial<NewShiftSchemaType> = {}
): NewShiftSchemaType => ({
  id: 'visit-1',
  startedAt: '2026-07-28T08:00:00.000Z',
  endedAt: '',
  orgName: 'TestOrg',
  serviceType: null,
  synced: 0,
  draft: false,
  status: 'RUNNING',
  createdAt: '2026-07-28T08:00:00.000Z',
  updatedAt: '2026-07-28T08:00:00.000Z',
  ...overrides
});

describe('mergeServerVisitIntoLocal', () => {
  it('Tier 1: server lifecycle fields always win', () => {
    const local = baseVisit({
      status: 'RUNNING',
      endedAt: '',
      synced: 0
    });
    const server = baseVisit({
      status: 'COMPLETED',
      endedAt: '2026-07-28T16:00:00.000Z',
      submittedAt: '2026-07-28T16:01:00.000Z',
      synced: 1,
      updatedAt: '2026-07-28T16:01:00.000Z'
    });

    const { merged } = mergeServerVisitIntoLocal(local, server);
    expect(merged.status).toBe('COMPLETED');
    expect(merged.endedAt).toBe('2026-07-28T16:00:00.000Z');
    expect(merged.submittedAt).toBe('2026-07-28T16:01:00.000Z');
    // Terminal status marks synced
    expect(merged.synced).toBe(1);
  });

  it('Tier 2 LWW: server wins when server updatedAt > local updatedAt', () => {
    const local = baseVisit({
      notes: 'local notes',
      updatedAt: '2026-07-28T10:00:00.000Z'
    });
    const server = baseVisit({
      notes: 'server notes',
      updatedAt: '2026-07-28T12:00:00.000Z'
    });

    const { merged } = mergeServerVisitIntoLocal(local, server);
    expect(merged.notes).toBe('server notes');
  });

  it('Tier 2 LWW: local wins when local updatedAt > server updatedAt', () => {
    const local = baseVisit({
      notes: 'local notes',
      updatedAt: '2026-07-28T14:00:00.000Z'
    });
    const server = baseVisit({
      notes: 'server notes',
      updatedAt: '2026-07-28T12:00:00.000Z'
    });

    const { merged } = mergeServerVisitIntoLocal(local, server);
    expect(merged.notes).toBe('local notes');
  });

  it('Tier 3: flags conflicts when timestamps tie and values differ', () => {
    const timestamp = '2026-07-28T12:00:00.000Z';
    const local = baseVisit({
      notes: 'local edit',
      updatedAt: timestamp
    });
    const server = baseVisit({
      notes: 'server edit',
      updatedAt: timestamp
    });

    const { merged, conflictFields } = mergeServerVisitIntoLocal(local, server);
    expect(conflictFields).toContain('notes');
    // Default: keep local for Tier 3 conflicts
    expect(merged.notes).toBe('local edit');
  });

  it('Tier 1 applies even when local synced === 0', () => {
    const local = baseVisit({
      status: 'RUNNING',
      synced: 0,
      careSessionId: 'old-session'
    });
    const server = baseVisit({
      status: 'RUNNING',
      careSessionId: 'new-session',
      queuePosition: 2
    });

    const { merged } = mergeServerVisitIntoLocal(local, server);
    expect(merged.careSessionId).toBe('new-session');
    expect(merged.queuePosition).toBe(2);
  });
});
