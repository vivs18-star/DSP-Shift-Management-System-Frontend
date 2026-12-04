import {
  EMPTY_DSP_MANAGEMENT_FILTERS,
  type DspManagementFilterValues
} from '../components/DspManagementFilters';

import type { DspManagementViewMode } from '../components/DspManagementViewToggle';

/** Query-string keys owned by the DSP Management list (other keys are preserved). */
export const DSP_MANAGEMENT_URL_KEYS = {
  view: 'view',
  selectedCounty: 'county',
  filterCounty: 'filterCounty',
  gender: 'gender',
  ageRange: 'age',
  availableWeekdays: 'days',
  search: 'q'
} as const;

const AGE_RANGES = new Set(['under_25', '25_34', '35_44', '45_54', '55_plus']);
const GENDERS = new Set(['MALE', 'FEMALE', 'OTHER']);
const WEEKDAYS = [
  'MONDAY',
  'TUESDAY',
  'WEDNESDAY',
  'THURSDAY',
  'FRIDAY',
  'SATURDAY',
  'SUNDAY'
];
const WEEKDAY_SET = new Set(WEEKDAYS);

export type DspManagementUrlState = {
  managementView: DspManagementViewMode;
  selectedCounty: string | null;
  filters: DspManagementFilterValues;
  search: string;
};

/** True when the URL carries any DSP list state key. */
export function hasDspManagementUrlState(params: URLSearchParams): boolean {
  return Object.values(DSP_MANAGEMENT_URL_KEYS).some((key) => params.has(key));
}

/** Read the persisted DSP list view / filters / search from the URL. */
export function parseDspManagementUrlState(
  params: URLSearchParams
): DspManagementUrlState {
  const k = DSP_MANAGEMENT_URL_KEYS;
  const managementView: DspManagementViewMode =
    params.get(k.view) === 'county' ? 'county' : 'all';
  const selectedCountyRaw = params.get(k.selectedCounty)?.trim() ?? '';
  const gender = params.get(k.gender)?.trim().toUpperCase() ?? '';
  const ageRange = params.get(k.ageRange)?.trim() ?? '';
  const days = (params.get(k.availableWeekdays) ?? '')
    .split(',')
    .map((d) => d.trim().toUpperCase())
    .filter((d) => WEEKDAY_SET.has(d));

  return {
    managementView,
    selectedCounty:
      managementView === 'county' && selectedCountyRaw
        ? selectedCountyRaw
        : null,
    filters: {
      ...EMPTY_DSP_MANAGEMENT_FILTERS,
      county: params.get(k.filterCounty)?.trim() ?? '',
      gender: GENDERS.has(gender) ? gender : '',
      ageRange: AGE_RANGES.has(ageRange) ? ageRange : '',
      availableWeekdays: WEEKDAYS.filter((d) => days.includes(d))
    },
    search: params.get(k.search) ?? ''
  };
}

/**
 * Write the DSP list state into a copy of `current`, keeping unrelated keys.
 * Empty / default values are omitted so the plain list URL stays clean.
 */
export function applyDspManagementUrlState(
  current: URLSearchParams,
  state: DspManagementUrlState
): URLSearchParams {
  const k = DSP_MANAGEMENT_URL_KEYS;
  const next = new URLSearchParams(current);
  for (const key of Object.values(k)) next.delete(key);

  if (state.managementView === 'county') {
    next.set(k.view, 'county');
    if (state.selectedCounty?.trim()) {
      next.set(k.selectedCounty, state.selectedCounty.trim());
    }
  }
  // Kept in county view too (it is just not applied there) so it survives toggles.
  if (state.filters.county.trim()) {
    next.set(k.filterCounty, state.filters.county.trim());
  }
  if (state.filters.gender.trim()) {
    next.set(k.gender, state.filters.gender.trim().toUpperCase());
  }
  if (state.filters.ageRange.trim()) {
    next.set(k.ageRange, state.filters.ageRange.trim());
  }
  if (state.filters.availableWeekdays.length > 0) {
    next.set(k.availableWeekdays, state.filters.availableWeekdays.join(','));
  }
  if (state.search.trim()) {
    next.set(k.search, state.search);
  }
  return next;
}
