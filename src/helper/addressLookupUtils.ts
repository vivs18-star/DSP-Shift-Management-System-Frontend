/** Strip a trailing "County" suffix so values match locations API names. */
export function normalizeCountyName(county: string | undefined): string {
  if (!county?.trim()) return '';
  return county.replace(/\s+County$/i, '').trim();
}

/** True when two county strings refer to the same place (ignores "County" suffix). */
export function countiesMatch(
  a: string | undefined,
  b: string | undefined
): boolean {
  const left = normalizeCountyName(a);
  const right = normalizeCountyName(b);
  return Boolean(left && right && left === right);
}

/** Pick the locations API county label that matches Google or form input. */
export function resolveCountyToOptionValue(
  optionNames: readonly string[],
  input: string | undefined
): string {
  if (!input?.trim()) return '';
  const trimmed = input.trim();
  if (optionNames.includes(trimmed)) return trimmed;
  const match = optionNames.find((name) => countiesMatch(name, trimmed));
  return match ?? trimmed;
}

/**
 * Normalize city names for comparison by expanding common abbreviations.
 * Handles differences like "St. Helens" vs "Saint Helens".
 */
export function normalizeCityName(city: string | undefined): string {
  const raw = String(city ?? '').trim();
  if (!raw) return '';
  return raw
    .toLowerCase()
    .replace(/\bst\.?\s/gi, 'saint ')
    .replace(/\bmt\.?\s/gi, 'mount ')
    .replace(/\bft\.?\s/gi, 'fort ')
    .replace(/\bpt\.?\s/gi, 'point ')
    .replace(/\bn\.?\s/gi, 'north ')
    .replace(/\bs\.?\s/gi, 'south ')
    .replace(/\be\.?\s/gi, 'east ')
    .replace(/\bw\.?\s/gi, 'west ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function normalizePostalCode(zip: string | undefined): string {
  return String(zip ?? '')
    .replace(/\D/g, '')
    .slice(0, 5);
}

export function buildStreetAndZipQuery(street: string, zip: string): string {
  const cleanStreet = street.trim();
  const cleanZip = zip.replace(/\D/g, '').slice(0, 5);
  if (!cleanStreet || cleanZip.length !== 5) return '';
  return `${cleanStreet}, ${cleanZip}, USA`;
}

function normalizeStreetForComparison(street: string): string {
  return street
    .toLowerCase()
    .replace(/\./g, '')
    .replace(/,/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * True when a geocode result plausibly refers to what the user typed in the
 * street field. Background lookup must not replace custom text with unrelated
 * Google street lines.
 */
export function streetGeocodeMatchesUserInput(
  userStreet: string,
  apiStreetOrAddress: { street?: string; address?: string }
): boolean {
  const user = normalizeStreetForComparison(userStreet);
  if (!user) return false;

  const apiRaw =
    apiStreetOrAddress.street?.trim() ||
    apiStreetOrAddress.address?.split(',')[0]?.trim() ||
    '';
  const api = normalizeStreetForComparison(apiRaw);
  if (!api) return false;

  if (api === user || api.startsWith(user) || user.startsWith(api)) {
    return true;
  }

  const userTokens = user.split(' ').filter(Boolean);
  const apiTokens = api.split(' ').filter(Boolean);
  if (userTokens.length === 0 || apiTokens.length === 0) return false;

  const userHouse = userTokens[0]?.match(/^\d+/)?.[0];
  const apiHouse = apiTokens[0]?.match(/^\d+/)?.[0];
  if (userHouse && apiHouse && userHouse !== apiHouse) {
    return false;
  }

  const compareLen = Math.min(userTokens.length, apiTokens.length, 4);
  for (let i = 0; i < compareLen; i += 1) {
    if (userTokens[i] !== apiTokens[i]) {
      return false;
    }
  }
  return true;
}
