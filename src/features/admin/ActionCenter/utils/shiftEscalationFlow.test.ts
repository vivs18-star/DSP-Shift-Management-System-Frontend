import { describe, expect, it } from 'vitest';

import {
  APPROVE_REJECT_SHIFT_ACTION,
  canShowShiftDetails,
  getShiftDetailsModalLabelKey,
  getShiftModalParamsFromTask,
  isApproveRejectShiftTask,
  isShiftReviewAdminRole,
  isShiftSourceReviewAlert,
  shouldOpenShiftDetailsDirectlyFromDeepLink
} from './shiftEscalationFlow';

import type { ActionItem } from '../api/types';

function buildTask(overrides: Partial<ActionItem> = {}): ActionItem {
  return {
    id: 'task-1',
    orgId: 'org-1',
    type: 'TASK',
    alertType: 'WORKFLOW_GENERATED',
    title: 'Escalation',
    details: 'Review shift',
    visitId: 'visit-1',
    visit: null,
    dspId: 'dsp-1',
    dsp: null,
    clientId: 'client-1',
    client: null,
    assignedToId: null,
    assignedTo: null,
    assignedGroupId: null,
    assignedGroup: null,
    priority: 'HIGH',
    status: 'PENDING',
    acknowledgedBy: null,
    acknowledgedAt: null,
    context: {
      actionType: APPROVE_REJECT_SHIFT_ACTION,
      visitId: 'visit-1',
      dspId: 'dsp-1'
    },
    taskType: null,
    requiresVerification: false,
    verifierId: null,
    completedBy: null,
    completedAt: null,
    verifiedBy: null,
    verifiedAt: null,
    rejectionReason: null,
    workflowId: null,
    shiftId: null,
    taskKey: null,
    taskSource: null,
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
    ...overrides
  };
}

describe('shiftEscalationFlow', () => {
  it('detects approve/reject shift workflow tasks', () => {
    expect(isApproveRejectShiftTask(buildTask())).toBe(true);
  });

  it('returns false when action metadata is missing', () => {
    expect(
      isApproveRejectShiftTask(
        buildTask({
          context: null
        })
      )
    ).toBe(false);
  });

  it('returns false when visit or dsp is missing', () => {
    expect(
      isApproveRejectShiftTask(
        buildTask({
          visitId: null
        })
      )
    ).toBe(false);
  });

  it('returns false when task is already acknowledged', () => {
    expect(
      isApproveRejectShiftTask(
        buildTask({
          status: 'ACKNOWLEDGED'
        })
      )
    ).toBe(false);
  });

  it('detects shift documentation incomplete alerts', () => {
    expect(
      canShowShiftDetails(
        buildTask({
          type: 'ALERT',
          alertType: 'SHIFT_DOCUMENTATION_INCOMPLETE',
          context: null
        })
      )
    ).toBe(true);
  });

  it('detects shift form submission alerts', () => {
    expect(
      canShowShiftDetails(
        buildTask({
          type: 'ALERT',
          alertType: 'SHIFT_FORM_SUBMISSION',
          context: {
            actionType: APPROVE_REJECT_SHIFT_ACTION,
            openShiftApproval: true
          }
        })
      )
    ).toBe(true);
  });

  it('returns false for unrelated alerts', () => {
    expect(
      canShowShiftDetails(
        buildTask({
          type: 'ALERT',
          alertType: 'SHIFT_TIME_OVERLAP',
          context: null
        })
      )
    ).toBe(false);
  });

  it('detects new behavior presented alerts for shift review', () => {
    const alert = buildTask({
      type: 'ALERT',
      alertType: 'NEW_BEHAVIOR_PRESENTED',
      context: { actionType: 'NEW_BEHAVIOR_PRESENTED' }
    });
    expect(canShowShiftDetails(alert)).toBe(true);
    expect(isShiftSourceReviewAlert(alert)).toBe(true);
    expect(getShiftDetailsModalLabelKey(alert)).toBe(
      'actionItem.modal.goToShift'
    );
    expect(shouldOpenShiftDetailsDirectlyFromDeepLink(alert)).toBe(false);
  });

  it('detects incident keyword, manual incident, and AI incident alerts for shift review', () => {
    for (const alertType of [
      'INCIDENT_KEYWORD_DETECTED',
      'MANUAL_INCIDENT_REPORTED',
      'AI_INCIDENT_DETECTED'
    ] as const) {
      const alert = buildTask({
        type: 'ALERT',
        alertType,
        context: null
      });
      expect(canShowShiftDetails(alert)).toBe(true);
      expect(isShiftSourceReviewAlert(alert)).toBe(true);
    }
  });

  it('still deep-links shift form alerts directly to shift review', () => {
    const alert = buildTask({
      type: 'ALERT',
      alertType: 'SHIFT_FORM_SUBMISSION',
      context: { openShiftApproval: true }
    });
    expect(shouldOpenShiftDetailsDirectlyFromDeepLink(alert)).toBe(true);
    expect(getShiftDetailsModalLabelKey(alert)).toBe(
      'actionItem.modal.showDetails'
    );
  });

  it('builds modal params from escalation task', () => {
    const params = getShiftModalParamsFromTask(
      buildTask({
        dsp: { id: 'dsp-1', firstName: 'Jane', lastName: 'Doe' }
      })
    );
    expect(params).toEqual({
      dspId: 'dsp-1',
      visitId: 'visit-1',
      dspName: 'Jane Doe'
    });
  });
});

describe('isShiftReviewAdminRole', () => {
  it('allows admin and superadmin only', () => {
    expect(isShiftReviewAdminRole('ADMIN')).toBe(true);
    expect(isShiftReviewAdminRole('SUPERADMIN')).toBe(true);
    expect(isShiftReviewAdminRole('DSP')).toBe(false);
    expect(isShiftReviewAdminRole('CARE_COORDINATOR')).toBe(false);
  });
});
