import type {
  BlackoutExceptionRequestDTO,
  BlackoutTimeDTO
} from '@api/types/blackoutTime.dto';

export type BlackoutActivityFilter = 'all' | 'active' | 'inactive';

export type BlackoutListFilterState = {
  clientId: string;
  county: string;
  city: string;
  school: string;
  activity: BlackoutActivityFilter;
};

export const EMPTY_BLACKOUT_LIST_FILTERS: BlackoutListFilterState = {
  clientId: '',
  county: '',
  city: '',
  school: '',
  activity: 'all'
};

type RuleFilterFields = Pick<
  BlackoutTimeDTO,
  | 'applyToAllClients'
  | 'clientIds'
  | 'counties'
  | 'cities'
  | 'schools'
  | 'isActive'
>;

type ExceptionFilterFields = Pick<BlackoutExceptionRequestDTO, 'clientId'> & {
  client?: BlackoutExceptionRequestDTO['client'];
};

/** Same address shape the API uses when matching a blackout city. */
export function extractCityFromAddress(
  address: string | null | undefined
): string {
  if (!address?.trim()) return '';
  const parts = address
    .split(',')
    .map((part) => part.trim())
    .filter(Boolean);
  if (parts.length >= 4) return parts[parts.length - 3] ?? '';
  if (parts.length === 3) return parts[1] ?? '';
  return '';
}

function listIncludes(
  list: Array<string | null | undefined>,
  value: string
): boolean {
  const needle = value.trim().toLowerCase();
  if (!needle) return false;
  return list.some((item) => item?.trim().toLowerCase() === needle);
}

/**
 * An empty targeting list means the rule does not restrict that dimension,
 * so it still matches a filter for that dimension.
 */
function dimensionMatches(
  list: string[] | null | undefined,
  value: string
): boolean {
  if (!value.trim()) return true;
  if (!list?.length) return true;
  return listIncludes(list, value);
}

export function hasBlackoutLocationFilters(
  filters: BlackoutListFilterState
): boolean {
  return Boolean(
    filters.clientId || filters.county || filters.city || filters.school
  );
}

export function hasBlackoutRuleFilters(
  filters: BlackoutListFilterState
): boolean {
  return hasBlackoutLocationFilters(filters) || filters.activity !== 'all';
}

export function blackoutRuleMatchesFilters(
  rule: RuleFilterFields,
  filters: BlackoutListFilterState
): boolean {
  if (filters.activity === 'active' && !rule.isActive) return false;
  if (filters.activity === 'inactive' && rule.isActive) return false;

  if (filters.clientId) {
    const appliesToClient =
      rule.applyToAllClients ||
      (rule.clientIds ?? []).includes(filters.clientId);
    if (!appliesToClient) return false;
  }

  if (!dimensionMatches(rule.counties, filters.county)) return false;
  if (!dimensionMatches(rule.cities, filters.city)) return false;
  if (!dimensionMatches(rule.schools, filters.school)) return false;
  return true;
}

export function blackoutExceptionMatchesFilters(
  item: ExceptionFilterFields,
  filters: BlackoutListFilterState
): boolean {
  if (filters.clientId && item.clientId !== filters.clientId) return false;

  if (filters.county && !listIncludes([item.client?.county], filters.county)) {
    return false;
  }

  if (filters.city) {
    const city = extractCityFromAddress(item.client?.address);
    if (!listIncludes([city], filters.city)) return false;
  }

  if (filters.school && !listIncludes([item.client?.school], filters.school)) {
    return false;
  }

  return true;
}

function uniqueSorted(values: Array<string | null | undefined>): string[] {
  const seen = new Map<string, string>();
  for (const raw of values) {
    const trimmed = raw?.trim();
    if (!trimmed) continue;
    const key = trimmed.toLowerCase();
    if (!seen.has(key)) seen.set(key, trimmed);
  }
  return [...seen.values()].sort((a, b) => a.localeCompare(b));
}

export function collectBlackoutFilterChoices(input: {
  rules: Array<Pick<BlackoutTimeDTO, 'counties' | 'cities' | 'schools'>>;
  exceptions: Array<{ client?: ExceptionFilterFields['client'] }>;
  schools: string[];
}): { counties: string[]; cities: string[]; schools: string[] } {
  return {
    counties: uniqueSorted([
      ...input.rules.flatMap((rule) => rule.counties ?? []),
      ...input.exceptions.map((item) => item.client?.county)
    ]),
    cities: uniqueSorted([
      ...input.rules.flatMap((rule) => rule.cities ?? []),
      ...input.exceptions.map((item) =>
        extractCityFromAddress(item.client?.address)
      )
    ]),
    schools: uniqueSorted([
      ...input.schools,
      ...input.rules.flatMap((rule) => rule.schools ?? []),
      ...input.exceptions.map((item) => item.client?.school)
    ])
  };
}
