import type { DspManagementFilterQuery } from '../components/DspManagementFilters';

/** Flatten DSP list filters into GET /user query params (strings for numeric ages). */
export function toUserListFilterParams(
  filters: DspManagementFilterQuery
): Record<string, string | number> {
  const out: Record<string, string | number> = {};
  if (filters.county?.trim()) out.county = filters.county.trim();
  if (filters.gender?.trim()) out.gender = filters.gender.trim().toUpperCase();
  if (filters.availableWeekdays?.length) {
    // Comma-separated so Nest receives `availableWeekdays=WEDNESDAY` reliably.
    out.availableWeekdays = filters.availableWeekdays
      .map((d) => d.trim().toUpperCase())
      .filter(Boolean)
      .join(',');
  }
  if (filters.ageMin != null && Number.isFinite(filters.ageMin)) {
    out.ageMin = filters.ageMin;
  }
  if (filters.ageMax != null && Number.isFinite(filters.ageMax)) {
    out.ageMax = filters.ageMax;
  }
  return out;
}
