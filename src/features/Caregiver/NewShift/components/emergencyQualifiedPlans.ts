import { emergencyPlanRepository } from '@api/repositories/emergencyPlan';
import { isCurrentEmergencyPlan } from '@api/utils/emergencyPlanStatus';

import type { EmergencyPlanDTO } from '@api/types/emergencyPlan.dto';
import type {
  ShiftEmergencyActivationResultDTO,
  ShiftEmergencyDisplayedPlanDTO,
  ShiftEmergencyQualifiedPlanOptionDTO
} from '@api/types/shiftEmergencyReport.dto';

export function mapEmergencyPlanToDisplayed(
  dto: EmergencyPlanDTO
): ShiftEmergencyDisplayedPlanDTO {
  return {
    id: dto.id,
    name: dto.name,
    planTemplateVersion: dto.formSubmission?.templateVersion?.version ?? null,
    template: dto.template ?? null,
    formSubmission: dto.formSubmission
      ? {
          id: dto.formSubmission.id,
          data: dto.formSubmission.data,
          templateVersion: dto.formSubmission.templateVersion ?? null
        }
      : null
  };
}

/** Normalize API activation payload (supports older responses). */
export function getInitialQualifiedPlans(
  activation: ShiftEmergencyActivationResultDTO | null
): ShiftEmergencyQualifiedPlanOptionDTO[] {
  if (!activation) {
    return [];
  }

  const raw = activation as ShiftEmergencyActivationResultDTO & {
    qualified_plans?: ShiftEmergencyQualifiedPlanOptionDTO[];
  };
  const fromApi = raw.qualifiedPlans ?? raw.qualified_plans;
  if (fromApi?.length) {
    return [...fromApi].sort((a, b) => b.matchPercent - a.matchPercent);
  }

  const list: ShiftEmergencyQualifiedPlanOptionDTO[] = [];
  if (activation.displayedPlan) {
    list.push({
      matchPercent: activation.planMatchPercent ?? 0,
      plan: activation.displayedPlan
    });
  }

  for (const other of activation.otherQualifiedPlans ?? []) {
    if (list.some((entry) => entry.plan.id === other.id)) {
      continue;
    }
    list.push({
      matchPercent: other.matchPercent,
      plan: {
        id: other.id,
        name: other.name,
        planTemplateVersion: null,
        template: null,
        formSubmission: null
      }
    });
  }

  return list.sort((a, b) => b.matchPercent - a.matchPercent);
}

/** Load full form content for alternate matches when API only sent summaries. */
export async function hydrateQualifiedPlans(
  plans: ShiftEmergencyQualifiedPlanOptionDTO[]
): Promise<ShiftEmergencyQualifiedPlanOptionDTO[]> {
  const hydrated = await Promise.all(
    plans.map(async (entry) => {
      const hasContent =
        entry.plan.formSubmission?.data != null ||
        entry.plan.formSubmission?.templateVersion?.schema != null;
      if (hasContent) {
        return entry;
      }
      try {
        const response = await emergencyPlanRepository.getById(entry.plan.id);
        const dto = (response.data?.data ?? response.data) as EmergencyPlanDTO;
        // A plan superseded or withdrawn since activation is no longer current.
        if (!isCurrentEmergencyPlan(dto)) {
          return null;
        }
        return {
          matchPercent: entry.matchPercent,
          plan: mapEmergencyPlanToDisplayed(dto)
        };
      } catch {
        return entry;
      }
    })
  );
  return hydrated
    .filter(
      (entry): entry is ShiftEmergencyQualifiedPlanOptionDTO => entry !== null
    )
    .sort((a, b) => b.matchPercent - a.matchPercent);
}
