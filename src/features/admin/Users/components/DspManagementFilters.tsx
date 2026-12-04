import type { DspManagementViewMode } from './DspManagementViewToggle';

export type DspManagementFilterValues = {
  county: string;
  gender: string;
  ageRange: string;
  availableWeekdays: string[];
};

export const EMPTY_DSP_MANAGEMENT_FILTERS: DspManagementFilterValues = {
  county: '',
  gender: '',
  ageRange: '',
  availableWeekdays: []
};

export type DspManagementFilterQuery = {
  county?: string;
  gender?: string;
  ageMin?: number;
  ageMax?: number;
  availableWeekdays?: string[];
};

const AGE_RANGE_BOUNDS: Record<string, { ageMin?: number; ageMax?: number }> = {
  under_25: { ageMax: 24 },
  '25_34': { ageMin: 25, ageMax: 34 },
  '35_44': { ageMin: 35, ageMax: 44 },
  '45_54': { ageMin: 45, ageMax: 54 },
  '55_plus': { ageMin: 55 }
};

export function dspFiltersToQueryParams(
  filters: DspManagementFilterValues,
  options: {
    managementView: DspManagementViewMode;
    selectedCounty?: string;
  }
): DspManagementFilterQuery {
  const county =
    options.managementView === 'county'
      ? options.selectedCounty?.trim() || undefined
      : filters.county.trim() || undefined;

  const gender = filters.gender.trim() || undefined;
  const availableWeekdays = filters.availableWeekdays
    .map((d) => d.trim().toUpperCase())
    .filter(Boolean);
  const ageBounds = filters.ageRange
    ? AGE_RANGE_BOUNDS[filters.ageRange]
    : undefined;

  return {
    ...(county ? { county } : {}),
    ...(gender ? { gender } : {}),
    ...(availableWeekdays.length > 0 ? { availableWeekdays } : {}),
    ...(ageBounds?.ageMin != null ? { ageMin: ageBounds.ageMin } : {}),
    ...(ageBounds?.ageMax != null ? { ageMax: ageBounds.ageMax } : {})
  };
}

export function countActiveDspManagementFilters(
  filters: DspManagementFilterValues,
  options: { includeCounty: boolean }
): number {
  let count = 0;
  if (options.includeCounty && filters.county.trim()) count += 1;
  if (filters.gender.trim()) count += 1;
  if (filters.ageRange.trim()) count += 1;
  if (filters.availableWeekdays.length > 0) count += 1;
  return count;
}
