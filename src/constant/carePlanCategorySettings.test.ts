import { describe, expect, it } from 'vitest';

import {
  INHERIT_CARE_PLAN_REQUIREMENTS,
  buildCarePlanCategoryMetadata,
  buildCategorySettingsMap,
  carePlanRequirementDraftFor,
  carePlanRequirementMetadata,
  isOneSummaryCategory,
  oneSummaryCategoryKeys,
  parseCarePlanCategorySettings,
  resolveCarePlanRequirementState
} from './carePlanCategorySettings';

describe('carePlanCategorySettings oneSummaryForSection flag', () => {
  it('parses oneSummaryForSection from category metadata', () => {
    expect(
      parseCarePlanCategorySettings({
        key: 'CHECKLIST',
        oneSummaryForSection: true
      }).oneSummaryForSection
    ).toBe(true);
  });

  it('defaults oneSummaryForSection to false', () => {
    expect(
      parseCarePlanCategorySettings({ key: 'CHECKLIST' }).oneSummaryForSection
    ).toBe(false);
  });

  it('persists oneSummaryForSection on save', () => {
    const on = buildCarePlanCategoryMetadata(
      { key: 'CHECKLIST', color: '#DCFCE7' },
      { color: '#DCFCE7', oneSummaryForSection: true }
    );
    expect(on.oneSummaryForSection).toBe(true);
    const off = buildCarePlanCategoryMetadata(
      { key: 'CHECKLIST', oneSummaryForSection: true },
      { color: '#DCFCE7', oneSummaryForSection: false }
    );
    expect(off.oneSummaryForSection).toBe(false);
  });

  it('lists the one-summary category keys from settings', () => {
    const map = buildCategorySettingsMap([
      { metadata: { key: 'goals', oneSummaryForSection: true } },
      { metadata: { key: 'CHECKLIST' } }
    ]);
    expect(oneSummaryCategoryKeys(map)).toEqual(['GOALS']);
  });

  it('matches categories case-insensitively, blank as CHECKLIST', () => {
    expect(isOneSummaryCategory(['CHECKLIST'], 'checklist')).toBe(true);
    expect(isOneSummaryCategory(['CHECKLIST'], undefined)).toBe(true);
    expect(isOneSummaryCategory(['CHECKLIST'], 'GOALS')).toBe(false);
    expect(isOneSummaryCategory(null, 'CHECKLIST')).toBe(false);
  });
});

describe('carePlanCategorySettings time/notes required defaults', () => {
  it('parses category-level defaults, treating anything but true as false', () => {
    expect(
      parseCarePlanCategorySettings({
        key: 'CHECKLIST',
        timeRequired: true,
        notesRequired: 'yes' as unknown as boolean
      })
    ).toMatchObject({ timeRequired: true, notesRequired: false });
  });

  it('persists the toggles on save and keeps stored values when not patched', () => {
    const saved = buildCarePlanCategoryMetadata(
      { key: 'CHECKLIST', color: '#DCFCE7' },
      { color: '#DCFCE7', timeRequired: true, notesRequired: false }
    );
    expect(saved.timeRequired).toBe(true);
    expect(saved.notesRequired).toBe(false);

    const kept = buildCarePlanCategoryMetadata(
      { key: 'CHECKLIST', color: '#DCFCE7', notesRequired: true },
      { color: '#DCFCE7' }
    );
    expect(kept.notesRequired).toBe(true);
    expect(kept.timeRequired).toBe(false);
  });

  it('shows an item as inherited when it matches its category or has no value', () => {
    expect(
      resolveCarePlanRequirementState(
        'timeRequired',
        { timeRequired: true },
        { timeRequired: true }
      )
    ).toEqual({ value: true, categoryDefault: true, overridden: false });
    expect(
      resolveCarePlanRequirementState('notesRequired', {}, {
        notesRequired: true
      })
    ).toEqual({ value: true, categoryDefault: true, overridden: false });
  });

  it('shows an item as overridden when it differs from its category', () => {
    expect(
      resolveCarePlanRequirementState(
        'notesRequired',
        { notesRequired: false },
        { notesRequired: true }
      )
    ).toEqual({ value: false, categoryDefault: true, overridden: true });
  });

  it('builds an edit draft holding only the overrides', () => {
    expect(
      carePlanRequirementDraftFor(
        { timeRequired: true, notesRequired: true },
        { timeRequired: false, notesRequired: true }
      )
    ).toEqual({ timeRequired: true, notesRequired: null });
  });

  it('omits inherited keys on create and resets them with null on edit', () => {
    const draft = { ...INHERIT_CARE_PLAN_REQUIREMENTS, timeRequired: false };
    expect(carePlanRequirementMetadata(draft, 'new')).toEqual({
      timeRequired: false
    });
    expect(carePlanRequirementMetadata(draft, 'edit')).toEqual({
      timeRequired: false,
      notesRequired: null
    });
  });
});

describe('carePlanCategorySettings condensed flag', () => {
  it('parses condensed from category metadata', () => {
    const parsed = parseCarePlanCategorySettings({
      key: 'CHECKLIST',
      color: '#DCFCE7',
      condensed: true
    });
    expect(parsed.condensed).toBe(true);
  });

  it('defaults condensed to false', () => {
    const parsed = parseCarePlanCategorySettings({
      key: 'CHECKLIST',
      color: '#DCFCE7'
    });
    expect(parsed.condensed).toBe(false);
  });

  it('persists condensed on save', () => {
    const metadata = buildCarePlanCategoryMetadata(
      { key: 'CHECKLIST', color: '#DCFCE7' },
      { color: '#DCFCE7', condensed: true, aiSummaryAvailable: false }
    );
    expect(metadata.condensed).toBe(true);
  });
});
