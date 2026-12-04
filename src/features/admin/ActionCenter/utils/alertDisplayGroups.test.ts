import { describe, expect, it } from 'vitest';

import {
  buildAlertGroupSummaries,
  resolveAlertDisplayGroup
} from './alertDisplayGroups';

import type { ActionItem } from '../api/types';

function makeAlert(
  partial: Pick<ActionItem, 'alertType' | 'createdAt' | 'priority'> &
    Partial<ActionItem>
): ActionItem {
  return {
    id: partial.id ?? 'id',
    orgId: 'org',
    type: 'ALERT',
    title: 't',
    details: null,
    status: 'PENDING',
    priority: partial.priority,
    alertType: partial.alertType,
    createdAt: partial.createdAt,
    updatedAt: partial.createdAt,
    visitId: null,
    dspId: null,
    clientId: null,
    assignedToId: null,
    assignedGroupId: null,
    taskType: null,
    taskSource: null,
    taskKey: null,
    requiresVerification: false,
    verifierId: null,
    context: null,
    dsp: null,
    client: null,
    visit: null,
    assignedGroup: null,
    assignedTo: null,
    acknowledgedBy: null,
    acknowledgedAt: null,
    completedBy: null,
    completedAt: null,
    verifiedBy: null,
    verifiedAt: null,
    rejectionReason: null,
    workflowId: null,
    shiftId: null
  };
}

describe('resolveAlertDisplayGroup', () => {
  it('maps incident alert types to INCIDENT_OCCURRED', () => {
    expect(resolveAlertDisplayGroup('MANUAL_INCIDENT_REPORTED')).toBe(
      'INCIDENT_OCCURRED'
    );
  });

  it('returns null for ungrouped alert types', () => {
    expect(resolveAlertDisplayGroup('MISSING_CLOCK_OUT')).toBeNull();
  });
});

describe('buildAlertGroupSummaries', () => {
  it('aggregates counts, priorities, and most recent date per group', () => {
    const rows = [
      makeAlert({
        alertType: 'MANUAL_INCIDENT_REPORTED',
        priority: 'HIGH',
        createdAt: '2026-09-20T10:00:00.000Z'
      }),
      makeAlert({
        alertType: 'INCIDENT_KEYWORD_DETECTED',
        priority: 'MEDIUM',
        createdAt: '2026-09-25T10:00:00.000Z'
      }),
      makeAlert({
        alertType: 'SHIFT_FORM_SUBMISSION',
        priority: 'LOW',
        createdAt: '2026-09-01T10:00:00.000Z'
      }),
      makeAlert({
        alertType: 'MISSING_CLOCK_OUT',
        priority: 'HIGH',
        createdAt: '2026-09-30T10:00:00.000Z'
      })
    ];

    const summaries = buildAlertGroupSummaries(rows);
    const incident = summaries.find((s) => s.id === 'INCIDENT_OCCURRED');
    const shiftForms = summaries.find((s) => s.id === 'SHIFT_FORMS');

    expect(incident?.total).toBe(2);
    expect(incident?.priorityCounts).toEqual({ high: 1, medium: 1, low: 0 });
    expect(incident?.mostRecentAt).toBe('2026-09-25T10:00:00.000Z');
    expect(shiftForms?.total).toBe(1);
    expect(shiftForms?.mostRecentAt).toBe('2026-09-01T10:00:00.000Z');
  });
});
