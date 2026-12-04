import { useEffect, useState } from 'react';

import {
  getInitialQualifiedPlans,
  hydrateQualifiedPlans
} from './emergencyQualifiedPlans';

import type {
  ShiftEmergencyActivationResultDTO,
  ShiftEmergencyQualifiedPlanOptionDTO
} from '@api/types/shiftEmergencyReport.dto';

export function useHydratedEmergencyQualifiedPlans(
  activation: ShiftEmergencyActivationResultDTO | null
): ShiftEmergencyQualifiedPlanOptionDTO[] {
  const [plans, setPlans] = useState<ShiftEmergencyQualifiedPlanOptionDTO[]>(
    () => getInitialQualifiedPlans(activation)
  );

  useEffect(() => {
    const initial = getInitialQualifiedPlans(activation);
    setPlans(initial);
    if (!activation || initial.length <= 1) {
      return;
    }
    const needsHydration = initial.some(
      (entry) =>
        !entry.plan.formSubmission?.templateVersion?.schema &&
        !entry.plan.formSubmission?.data
    );
    if (!needsHydration) {
      return;
    }
    void hydrateQualifiedPlans(initial).then(setPlans);
  }, [activation]);

  return plans;
}
