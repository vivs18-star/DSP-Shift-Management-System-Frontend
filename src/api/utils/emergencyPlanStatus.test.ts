import { describe, expect, it } from 'vitest';

import {
  filterCurrentEmergencyPlans,
  isCurrentEmergencyPlan,
  resolveEmergencyPlanStatus
} from './emergencyPlanStatus';

describe('emergency plan status', () => {
  it('treats a plan without a status as APPROVED (legacy rows)', () => {
    expect(resolveEmergencyPlanStatus({})).toBe('APPROVED');
    expect(isCurrentEmergencyPlan({})).toBe(true);
  });

  it('only renders APPROVED plans as current', () => {
    expect(isCurrentEmergencyPlan({ status: 'APPROVED' })).toBe(true);
    expect(isCurrentEmergencyPlan({ status: 'SUPERSEDED' })).toBe(false);
    expect(isCurrentEmergencyPlan({ status: 'WITHDRAWN' })).toBe(false);
  });

  it('honours the server isCurrent flag', () => {
    expect(
      isCurrentEmergencyPlan({ status: 'APPROVED', isCurrent: false })
    ).toBe(false);
  });

  it('hides superseded and withdrawn plans and keeps the API order', () => {
    const plans = [
      { id: 'v3', status: 'APPROVED' as const },
      { id: 'v2', status: 'SUPERSEDED' as const },
      { id: 'w', status: 'WITHDRAWN' as const },
      { id: 'legacy' }
    ];

    expect(filterCurrentEmergencyPlans(plans).map((plan) => plan.id)).toEqual([
      'v3',
      'legacy'
    ]);
  });
});
