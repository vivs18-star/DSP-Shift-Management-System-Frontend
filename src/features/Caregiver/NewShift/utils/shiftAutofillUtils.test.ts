import { describe, expect, it, vi } from 'vitest';

import {
  isFormEligibleForAutofill,
  applyVisitAutofillFields,
  applyShiftAutofill
} from './shiftAutofillUtils';

import type {
  ShiftAutofillVisitPrefill,
  ShiftCarePlanItemDTO
} from '@api/types/shiftCarePlan.dto';

describe('shiftAutofillUtils', () => {
  describe('isFormEligibleForAutofill', () => {
    const emptyValues = {
      serviceType: undefined,
      notes: '',
      clientPresent: false,
      medicationReviewed: false,
      followUp: false,
      safetyCheck: false
    };

    it('returns true when form and checklist are blank', () => {
      expect(isFormEligibleForAutofill(emptyValues, [])).toBe(true);
    });

    it('returns false when service type is set', () => {
      expect(
        isFormEligibleForAutofill(
          {
            ...emptyValues,
            serviceType: { label: 'Wellness', value: 'wellness_check' }
          },
          []
        )
      ).toBe(false);
    });

    const carePlanItem = (
      overrides: Partial<ShiftCarePlanItemDTO>
    ): ShiftCarePlanItemDTO => ({
      id: 'item-1',
      snapshotId: 'snapshot-1',
      visitId: 'visit-1',
      clientId: 'client-1',
      sourceLabelKey: 'label-1',
      label: 'Medication',
      frequencyKind: 'DAILY',
      commentRequired: false,
      status: 'PENDING',
      completedAt: null,
      completedByUserId: null,
      comment: null,
      clientUpdatedAt: '2026-07-30T18:00:00.000Z',
      ...overrides
    });

    it('stays eligible when the only progress is a carried-forward row', () => {
      const carriedForward = carePlanItem({
        status: 'COMPLETED',
        completedAt: '2026-07-30T06:33:00.000Z',
        completedByUserId: null,
        comment: null
      });
      expect(isFormEligibleForAutofill(emptyValues, [carriedForward])).toBe(
        true
      );
    });

    it('returns false once a DSP completes an item', () => {
      const dspCompleted = carePlanItem({
        status: 'COMPLETED',
        completedAt: '2026-07-30T18:05:00.000Z',
        completedByUserId: 'dsp-1'
      });
      expect(isFormEligibleForAutofill(emptyValues, [dspCompleted])).toBe(
        false
      );
    });

    it('returns false once an item has a comment', () => {
      const commented = carePlanItem({ comment: 'Given at 18:05' });
      expect(isFormEligibleForAutofill(emptyValues, [commented])).toBe(false);
    });
  });

  describe('applyVisitAutofillFields', () => {
    it('sets visit-level fields from backend prefill payload', () => {
      const setValue = vi.fn();
      const visitPrefill: ShiftAutofillVisitPrefill = {
        serviceType: 'wellness_check',
        notes: 'Rephrased notes from backend',
        clientPresent: true,
        clientPresentNote: 'Present',
        medicationReviewed: false,
        medicationReviewedNote: null,
        followUp: true,
        followUpNote: 'Follow up needed',
        safetyCheck: true,
        safetyCheckNote: 'Safe'
      };

      applyVisitAutofillFields({
        visitPrefill,
        setValue,
        typeOptions: [{ label: 'Wellness Check', value: 'wellness_check' }]
      });

      expect(setValue).toHaveBeenCalledWith(
        'notes',
        'Rephrased notes from backend',
        expect.objectContaining({ shouldDirty: true })
      );
    });
  });

  describe('applyShiftAutofill', () => {
    it('returns backend rephrase flags without calling AI from the frontend', async () => {
      const setValue = vi.fn();
      const handleItemChange = vi.fn().mockResolvedValue(undefined);

      const result = await applyShiftAutofill({
        candidate: {
          eligible: true,
          notesRephrased: true,
          notesRephraseFailed: false,
          visitPrefill: {
            serviceType: null,
            notes: 'Rephrased notes',
            clientPresent: false,
            clientPresentNote: null,
            medicationReviewed: false,
            medicationReviewedNote: null,
            followUp: false,
            followUpNote: null,
            safetyCheck: false,
            safetyCheckNote: null
          },
          itemPrefill: []
        },
        setValue,
        handleItemChange,
        typeOptions: [],
        carePlanItems: []
      });

      expect(result.notesRephrased).toBe(true);
      expect(result.notesRephraseFailed).toBe(false);
    });

    it('does not complete checklist items or visit checklist fields', async () => {
      const setValue = vi.fn();
      const handleItemChange = vi.fn().mockResolvedValue(undefined);

      await applyShiftAutofill({
        candidate: {
          eligible: true,
          visitPrefill: {
            serviceType: 'wellness_check',
            notes: 'Prior notes',
            clientPresent: true,
            clientPresentNote: 'Present',
            medicationReviewed: true,
            medicationReviewedNote: 'Reviewed',
            followUp: true,
            followUpNote: 'Follow up',
            safetyCheck: true,
            safetyCheckNote: 'Safe'
          },
          itemPrefill: [
            {
              itemId: 'item-1',
              sourceLabelKey: 'label-1',
              status: 'COMPLETED',
              comment: 'done last shift'
            }
          ]
        },
        setValue,
        handleItemChange,
        typeOptions: [{ label: 'Wellness', value: 'wellness_check' }],
        carePlanItems: [
          {
            id: 'item-1',
            snapshotId: 'snap-1',
            visitId: 'visit-1',
            clientId: 'client-1',
            sourceLabelKey: 'label-1',
            label: 'Meds',
            frequencyKind: 'ONCE_PER_SHIFT',
            commentRequired: false,
            status: 'PENDING',
            clientUpdatedAt: '2026-09-02T00:00:00.000Z'
          }
        ]
      });

      expect(handleItemChange).not.toHaveBeenCalled();
      expect(setValue).toHaveBeenCalledWith(
        'notes',
        'Prior notes',
        expect.objectContaining({ shouldDirty: true })
      );
      expect(setValue).not.toHaveBeenCalledWith(
        'clientPresent',
        expect.anything(),
        expect.anything()
      );
      expect(setValue).not.toHaveBeenCalledWith(
        'medicationReviewed',
        expect.anything(),
        expect.anything()
      );
    });
  });
});
