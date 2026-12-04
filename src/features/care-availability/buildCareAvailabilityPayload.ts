import {
  CARE_WEEKDAYS,
  type CareAvailabilityDTO,
  type CareAvailabilityFormState,
  type CareSelectionInput,
  type UpdateCareAvailabilityDTO
} from './careAvailabilityTypes';

const EXPLANATION_LABELS = new Set(['Depends', 'Other']);

export function buildCareAvailabilityPayload(
  form: CareAvailabilityFormState
): UpdateCareAvailabilityDTO {
  const optionById = new Map(form.options.map((option) => [option.id, option]));

  const selections: CareSelectionInput[] = [];

  for (const [category, ids] of Object.entries(form.selectedIds)) {
    if (category === 'CARE_OIS_LEVEL' && !form.oisCertification) continue;

    for (const id of ids ?? []) {
      const selection: CareSelectionInput = { systemConfigId: id };
      const label = optionById.get(id)?.label.trim() ?? '';
      const explanation = form.explanations[id]?.trim();

      if (EXPLANATION_LABELS.has(label) && explanation) {
        selection.explanation = explanation;
      }
      selections.push(selection);
    }
  }

  for (const weekday of CARE_WEEKDAYS) {
    for (const id of form.availability[weekday] ?? []) {
      selections.push({ systemConfigId: id, weekday });
    }
  }

  return {
    acceptingNewClients: form.acceptingNewClients,
    emergencyShiftCoverage: form.emergencyShiftCoverage,
    ableToTransport: form.ableToTransport,
    hasOwnVehicle: form.hasOwnVehicle,
    medicationManagement: form.medicationManagement,
    medicalEquipment: form.medicalEquipment,
    pbspSupport: form.pbspSupport,
    oisCertification: form.oisCertification,
    aboutMe: form.aboutMe.trim() || null,
    selections
  };
}

/** Rebuild a full replace payload from a loaded profile, with one flag overridden. */
export function careProfileToUpdatePayload(
  profile: CareAvailabilityDTO,
  acceptingNewClients: boolean
): UpdateCareAvailabilityDTO {
  return {
    acceptingNewClients,
    emergencyShiftCoverage: profile.emergencyShiftCoverage,
    ableToTransport: profile.ableToTransport,
    hasOwnVehicle: profile.hasOwnVehicle,
    medicationManagement: profile.medicationManagement,
    medicalEquipment: profile.medicalEquipment,
    pbspSupport: profile.pbspSupport,
    oisCertification: profile.oisCertification,
    aboutMe: profile.aboutMe,
    selections: (profile.selections ?? []).map((selection) => {
      const row: CareSelectionInput = {
        systemConfigId: selection.systemConfigId
      };
      if (selection.weekday) row.weekday = selection.weekday;
      if (selection.explanation) row.explanation = selection.explanation;
      return row;
    })
  };
}
