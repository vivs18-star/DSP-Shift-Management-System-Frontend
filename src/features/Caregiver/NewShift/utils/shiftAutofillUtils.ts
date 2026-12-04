import type { OptionTypeGlobal } from '@/types';

import type {
  ShiftAutofillCandidateResponse,
  ShiftAutofillVisitPrefill,
  ShiftCarePlanItemDTO,
  ShiftCarePlanItemStatus
} from '@api/types/shiftCarePlan.dto';
import type { NewShiftFormSchemaType } from '@schema/shiftSchema';
import type { UseFormSetValue } from 'react-hook-form';

const AUTOFILL_DISMISS_KEY_PREFIX = 'autofill-dismissed-';
const AUTOFILL_PENDING_KEY_PREFIX = 'autofill-pending-';

export function getAutofillDismissKey(visitId: string): string {
  return `${AUTOFILL_DISMISS_KEY_PREFIX}${visitId}`;
}

export function getAutofillPendingKey(visitId: string): string {
  return `${AUTOFILL_PENDING_KEY_PREFIX}${visitId}`;
}

/** Set after clock-in so the ongoing shift page waits for care-plan readiness. */
export function markAutofillPendingCheck(visitId: string): void {
  try {
    sessionStorage.setItem(getAutofillPendingKey(visitId), '1');
  } catch {
    /* ignore storage failures */
  }
}

export function clearAutofillPendingCheck(visitId: string): void {
  try {
    sessionStorage.removeItem(getAutofillPendingKey(visitId));
  } catch {
    /* ignore storage failures */
  }
}

export function isAutofillPendingCheck(visitId: string): boolean {
  try {
    return sessionStorage.getItem(getAutofillPendingKey(visitId)) === '1';
  } catch {
    return false;
  }
}

export function isAutofillDismissedForVisit(visitId: string): boolean {
  try {
    return sessionStorage.getItem(getAutofillDismissKey(visitId)) === '1';
  } catch {
    return false;
  }
}

export function dismissAutofillForVisit(visitId: string): void {
  try {
    sessionStorage.setItem(getAutofillDismissKey(visitId), '1');
  } catch {
    /* ignore storage failures */
  }
}

export function isFormEligibleForAutofill(
  values: Partial<
    Pick<
      NewShiftFormSchemaType,
      | 'serviceType'
      | 'notes'
      | 'clientPresent'
      | 'medicationReviewed'
      | 'followUp'
      | 'safetyCheck'
    >
  >,
  carePlanItems: ShiftCarePlanItemDTO[]
): boolean {
  const hasServiceType = Boolean(values.serviceType?.value);
  const hasNotes = Boolean((values.notes ?? '').trim());
  const hasChecklist =
    values.clientPresent ||
    values.medicationReviewed ||
    values.followUp ||
    values.safetyCheck;
  // A row carried forward at clock-in is COMPLETED but has no comment and no
  // completedByUserId. That is not the DSP's own work, so it must not suppress
  // the autofill offer. handleItemChange stamps completedByUserId on every
  // DSP-driven status change.
  const hasCarePlanProgress = carePlanItems.some(
    (item) =>
      Boolean(item.completedByUserId) || Boolean((item.comment ?? '').trim())
  );

  return !hasServiceType && !hasNotes && !hasChecklist && !hasCarePlanProgress;
}

type ApplyShiftAutofillParams = {
  candidate: ShiftAutofillCandidateResponse;
  setValue: UseFormSetValue<NewShiftFormSchemaType>;
  /** Kept for call-site compatibility; checklist items are no longer auto-filled. */
  handleItemChange: (
    itemId: string,
    patch: {
      status: ShiftCarePlanItemStatus;
      comment?: string;
      aiFlags?: null;
    }
  ) => Promise<void>;
  typeOptions: OptionTypeGlobal[];
  carePlanItems: ShiftCarePlanItemDTO[];
};

type ApplyVisitAutofillParams = {
  visitPrefill: ShiftAutofillVisitPrefill;
  setValue: ApplyShiftAutofillParams['setValue'];
  typeOptions: OptionTypeGlobal[];
};

function resolveServiceTypeOption(
  serviceType: string | null | undefined,
  typeOptions: OptionTypeGlobal[]
): OptionTypeGlobal | undefined {
  if (!serviceType) return undefined;
  return (
    typeOptions.find((option) => option.value === serviceType) ?? {
      label: serviceType,
      value: serviceType
    }
  );
}

export function applyVisitAutofillFields(
  params: ApplyVisitAutofillParams
): void {
  const { visitPrefill, setValue, typeOptions } = params;

  const serviceType = resolveServiceTypeOption(
    visitPrefill.serviceType,
    typeOptions
  );
  if (serviceType) {
    setValue('serviceType', serviceType, {
      shouldValidate: true,
      shouldDirty: true
    });
  }

  const notes = (visitPrefill.notes ?? '').trim();
  if (notes) {
    setValue('notes', notes, {
      shouldValidate: true,
      shouldDirty: true
    });
  }

  // Visit checklist (Client Present / Medication / Follow Up / Safety) and
  // attendant care supports items are intentionally not auto-filled — DSPs
  // must document those for the current shift.
}

export async function applyShiftAutofill(
  params: ApplyShiftAutofillParams
): Promise<{ notesRephrased: boolean; notesRephraseFailed: boolean }> {
  const { candidate, setValue, typeOptions } = params;

  if (candidate.visitPrefill) {
    applyVisitAutofillFields({
      visitPrefill: candidate.visitPrefill,
      setValue,
      typeOptions
    });
  }

  // itemPrefill / handleItemChange intentionally unused: checklist rows stay
  // pending for this shift even when a prior match is offered.

  return {
    notesRephrased: candidate.notesRephrased ?? false,
    notesRephraseFailed: candidate.notesRephraseFailed ?? false
  };
}
