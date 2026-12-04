import { useInfiniteQuery, useQuery } from '@api/index';
import {
  locationsRepository,
  type LocationCityListResponse,
  type LocationState
} from '@api/repositories/locations';

import type { InfiniteData } from '@tanstack/react-query';
const CITY_PAGE_SIZE = 50;

export const locationQueryKeys = {
  countries: ['locations', 'countries'] as const,
  states: (countryId?: string) => ['locations', 'states', countryId] as const,
  counties: (stateId?: string) => ['locations', 'counties', stateId] as const,
  cities: (stateId?: string, search?: string, includeNames?: string[]) =>
    ['locations', 'cities', stateId, search ?? '', includeNames ?? []] as const,
  inferState: (counties: string[], cities: string[]) =>
    ['locations', 'infer-state', counties, cities] as const
};

export const useLocationCountries = (enabled = true) =>
  useQuery({
    queryKey: locationQueryKeys.countries,
    queryFn: () => locationsRepository.getCountries(),
    enabled,
    staleTime: 1000 * 60 * 60
  });

export const useLocationStates = (countryId?: string) =>
  useQuery({
    queryKey: locationQueryKeys.states(countryId),
    queryFn: () => locationsRepository.getStates(countryId as string),
    enabled: Boolean(countryId),
    staleTime: 1000 * 60 * 60
  });

export const useLocationCounties = (stateId?: string) =>
  useQuery({
    queryKey: locationQueryKeys.counties(stateId),
    queryFn: () => locationsRepository.getCounties(stateId as string),
    enabled: Boolean(stateId),
    staleTime: 1000 * 60 * 60
  });

export const useLocationCitiesInfinite = (
  stateId?: string,
  search?: string,
  includeNames: string[] = [],
  enabled = true
) =>
  useInfiniteQuery<
    LocationCityListResponse,
    Error,
    InfiniteData<LocationCityListResponse>,
    ReturnType<typeof locationQueryKeys.cities>,
    number
  >({
    queryKey: locationQueryKeys.cities(stateId, search, includeNames),
    queryFn: async ({ pageParam }) => {
      const envelope = await locationsRepository.getCities({
        stateId: stateId as string,
        search: search?.trim() || undefined,
        includeNames: pageParam === 0 ? includeNames : undefined,
        limit: CITY_PAGE_SIZE,
        offset: pageParam
      });
      return envelope.data;
    },
    initialPageParam: 0,
    getNextPageParam: (lastPage, _allPages, lastPageParam) => {
      const nextOffset = lastPageParam + lastPage.limit;
      if (nextOffset >= lastPage.total) return undefined;
      return nextOffset;
    },
    enabled: Boolean(stateId) && enabled,
    staleTime: search?.trim() ? 30_000 : 1000 * 60 * 10
  });

export const useInferLocationState = (
  counties: string[],
  cities: string[],
  enabled: boolean
) =>
  useQuery({
    queryKey: locationQueryKeys.inferState(counties, cities),
    queryFn: () => locationsRepository.inferState({ counties, cities }),
    enabled: enabled && (counties.length > 0 || cities.length > 0),
    staleTime: 1000 * 60 * 5
  });

export function toLocationSelectOptions<T extends { id: string; name: string }>(
  rows: T[] | undefined
) {
  return (rows ?? []).map((row) => ({
    label: row.name,
    value: row.name
  }));
}

export function findStateOptionByName(
  states: LocationState[] | undefined,
  stateName: string
) {
  if (!states?.length || !stateName.trim()) return null;
  const normalized = stateName.trim().toLowerCase();
  return (
    states.find((state) => state.name.toLowerCase() === normalized) ??
    states.find((state) => state.code.toLowerCase() === normalized) ??
    null
  );
}

export function resolveStateDisplayName(
  states: LocationState[] | undefined,
  input: string | undefined
): string {
  return (
    findStateOptionByName(states, input ?? '')?.name ?? input?.trim() ?? ''
  );
}
