import type {
  EmergencyPlanDTO,
  EmergencyPlanStatus
} from '@api/types/emergencyPlan.dto';

type PlanStatusFields = Pick<EmergencyPlanDTO, 'status' | 'isCurrent'>;

/**
 * Status of a plan as the API reports it. Legacy rows without a status are
 * APPROVED (same default as the API's `isCurrentEmergencyPlan`).
 */
export const resolveEmergencyPlanStatus = (
  plan: Pick<EmergencyPlanDTO, 'status'>
): EmergencyPlanStatus => plan.status ?? 'APPROVED';

/**
 * Only an APPROVED plan is current. SUPERSEDED (replaced by a newer version)
 * and WITHDRAWN plans must never render as the client's current plan.
 * When the API sends `isCurrent: false` (e.g. deleted) the plan is not current
 * either, whatever its status.
 */
export const isCurrentEmergencyPlan = (plan: PlanStatusFields): boolean => {
  if (plan.isCurrent === false) return false;
  return resolveEmergencyPlanStatus(plan) === 'APPROVED';
};

/** Drops SUPERSEDED / WITHDRAWN plans, keeping the API's order. */
export const filterCurrentEmergencyPlans = <T extends PlanStatusFields>(
  plans: readonly T[]
): T[] => plans.filter(isCurrentEmergencyPlan);
