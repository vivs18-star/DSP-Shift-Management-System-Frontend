import { useMemo } from 'react';

import { USER_ROLE, type UserDTO } from '@api/types/user.dto';
import { useGetUserList } from '@api/user';

import { countDspsByCounty } from '../utils/dspCountyUtils';
import { toUserListFilterParams } from '../utils/dspListQueryParams';
import { OREGON_COUNTY_OPTIONS } from '../utils/oregonCounties';

import type { DspManagementFilterQuery } from '../components/DspManagementFilters';

/** Upper bound of DSPs fetched (county fields only) to build per-county counts. */
const COUNTY_COUNT_FETCH_LIMIT = 1000;

const OREGON_COUNTY_LABELS = OREGON_COUNTY_OPTIONS.map((opt) => opt.value);

function readRows(payload: unknown): UserDTO[] {
  if (!payload || typeof payload !== 'object') return [];
  const p = payload as Record<string, unknown>;
  const inner =
    p.data && typeof p.data === 'object' && !Array.isArray(p.data)
      ? (p.data as Record<string, unknown>)
      : p;
  if (Array.isArray(inner.rows)) return inner.rows as UserDTO[];
  if (Array.isArray(inner.data)) return inner.data as UserDTO[];
  return [];
}

/**
 * DSP counts per Oregon county for the County View, using GET /user with the
 * same gender / age / available-day filters and search as the list (county
 * excluded). Multi-county DSPs count toward every county they are assigned to.
 * Returns `undefined` counts while loading or on error so the list degrades to
 * plain county names.
 */
export function useDspCountyCounts({
  filters,
  search,
  enabled
}: {
  filters: DspManagementFilterQuery;
  search: string;
  enabled: boolean;
}): { counts: Record<string, number> | undefined; isLoading: boolean } {
  const filterParams = useMemo(() => {
    const rest: DspManagementFilterQuery = { ...filters };
    delete rest.county;
    return toUserListFilterParams(rest);
  }, [filters]);

  const trimmedSearch = search.trim();

  const { data, isLoading, isError } = useGetUserList<UserDTO>({
    columns: ['id', 'county', 'stateCounties'],
    userType: USER_ROLE.DSP,
    excludeSelf: 'true',
    page: 1,
    limit: COUNTY_COUNT_FETCH_LIMIT,
    ...filterParams,
    ...(trimmedSearch ? { search: trimmedSearch } : {}),
    enabled
  });

  const counts = useMemo(() => {
    if (!data || isError) return undefined;
    return countDspsByCounty(readRows(data), OREGON_COUNTY_LABELS);
  }, [data, isError]);

  return { counts, isLoading: enabled && isLoading };
}

export default useDspCountyCounts;
