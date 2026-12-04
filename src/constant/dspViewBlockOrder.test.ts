import { describe, expect, it } from 'vitest';

import {
  DSP_VIEW_BLOCK_DEFAULT_ORDER,
  buildDspViewFlexOrder,
  resolveDspViewBlockOrder
} from './dspViewBlockOrder';

describe('resolveDspViewBlockOrder', () => {
  it('returns the default order for null, undefined, and empty array', () => {
    expect(resolveDspViewBlockOrder(null)).toEqual(
      DSP_VIEW_BLOCK_DEFAULT_ORDER
    );
    expect(resolveDspViewBlockOrder(undefined)).toEqual(
      DSP_VIEW_BLOCK_DEFAULT_ORDER
    );
    expect(resolveDspViewBlockOrder([])).toEqual(DSP_VIEW_BLOCK_DEFAULT_ORDER);
  });

  it('keeps a saved permutation', () => {
    const saved = [...DSP_VIEW_BLOCK_DEFAULT_ORDER].reverse();
    expect(resolveDspViewBlockOrder(saved)).toEqual(saved);
  });

  it('drops unknown ids and keeps the first duplicate', () => {
    expect(
      resolveDspViewBlockOrder(['photo', 'bogus', 'photo', 'notepad'])
    ).toEqual([
      'photo',
      'notepad',
      'carePlan',
      'aiSummary',
      'shiftNotes',
      'medicalProfessionalVisits',
      'reviewPlans',
      'reportIncident'
    ]);
  });

  it('appends missing known ids in default relative order', () => {
    expect(resolveDspViewBlockOrder(['photo', 'notepad'])).toEqual([
      'photo',
      'notepad',
      'carePlan',
      'aiSummary',
      'shiftNotes',
      'medicalProfessionalVisits',
      'reviewPlans',
      'reportIncident'
    ]);
  });

  it('inserts newly added blocks after their default predecessor (merge/upgrade)', () => {
    // Pre-feature org setting: medicalProfessionalVisits did not exist yet.
    const preFeatureSaved = [
      'notepad',
      'carePlan',
      'aiSummary',
      'shiftNotes',
      'reviewPlans',
      'reportIncident',
      'photo'
    ];
    expect(resolveDspViewBlockOrder(preFeatureSaved)).toEqual([
      'notepad',
      'carePlan',
      'aiSummary',
      'shiftNotes',
      'medicalProfessionalVisits',
      'reviewPlans',
      'reportIncident',
      'photo'
    ]);
  });
});

describe('buildDspViewFlexOrder', () => {
  it('maps each id to 10 plus its index', () => {
    const order = buildDspViewFlexOrder([
      'photo',
      'notepad',
      'carePlan',
      'aiSummary',
      'shiftNotes',
      'medicalProfessionalVisits',
      'reviewPlans',
      'reportIncident'
    ]);
    expect(order.photo).toBe(10);
    expect(order.notepad).toBe(11);
    expect(order.reportIncident).toBe(17);
  });
});
