export type UserStateCountyEntry = {
  state: string;
  counties: string[];
  /** When true, locations API has counties for this state (yup / UI). Not sent to API. */
  countyRequired?: boolean;
};

export function normalizeUserStateCounties(
  entries: UserStateCountyEntry[] | undefined | null
): UserStateCountyEntry[] {
  if (!entries?.length) return [];

  const seen = new Set<string>();
  const normalized: UserStateCountyEntry[] = [];

  for (const entry of entries) {
    const state = entry.state?.trim();
    if (!state || seen.has(state.toLowerCase())) continue;

    const counties = Array.from(
      new Set(
        (entry.counties ?? [])
          .map((c) => c?.trim())
          .filter((c): c is string => Boolean(c))
      )
    );

    seen.add(state.toLowerCase());
    normalized.push({
      state,
      counties,
      ...(entry.countyRequired !== undefined
        ? { countyRequired: entry.countyRequired }
        : {})
    });
  }

  return normalized;
}

/** Home address state only — excludes legacy flattened multi-state `state` column values. */
export function parseHomeStateFromUser(user: {
  state?: string | null;
}): string {
  const raw = user.state?.trim() ?? '';
  if (!raw || raw.includes(',')) return '';
  return raw;
}

/** Home address county — ignores legacy comma-separated coverage values. */
export function parseHomeCountyFromUser(user: {
  state?: string | null;
  county?: string | null;
}): string {
  const state = parseHomeStateFromUser(user);
  if (!state) return '';

  const raw = user.county?.trim() ?? '';
  if (!raw || raw.includes(',')) return '';

  return raw;
}

/** Parse API user location fields into multi-select form values. */
export function parseUserStateCountiesFromUser(user: {
  stateCounties?: UserStateCountyEntry[] | null;
  state?: string | null;
  county?: string | null;
}): UserStateCountyEntry[] {
  const fromJson = normalizeUserStateCounties(user.stateCounties ?? undefined);
  if (fromJson.length > 0) return fromJson;

  const state = user.state?.trim();
  const county = user.county?.trim();
  if (!state) return [];
  return [{ state, counties: county ? [county] : [] }];
}

export function flattenUserStateCounties(entries: UserStateCountyEntry[]): {
  state?: string;
  county?: string;
} {
  const normalized = normalizeUserStateCounties(entries);
  if (normalized.length === 0) {
    return { state: undefined, county: undefined };
  }

  return {
    state: normalized.map((e) => e.state).join(', '),
    county: normalized.flatMap((e) => e.counties).join(', ')
  };
}

export function userStateCountiesForApi(
  entries: UserStateCountyEntry[] | undefined | null
): UserStateCountyEntry[] | undefined {
  const normalized = normalizeUserStateCounties(entries);
  if (normalized.length === 0) return undefined;
  return normalized.map(({ state, counties }) => ({ state, counties }));
}
