export type AddressSuggestion = {
  id: string;
  address: string;
  /** Street line, shown as the emphasized row in the picker. */
  primary: string;
  /** City / state / ZIP remainder, shown beneath the street line. */
  secondary: string;
};

export type RawAddressSuggestion = Partial<AddressSuggestion>;

/**
 * The split street/locality fields were added after the endpoint shipped, so a
 * payload without them still has to render a usable row.
 */
export const normalizeAddressSuggestion = (
  raw: RawAddressSuggestion,
  index: number
): AddressSuggestion | null => {
  const address = (raw.address ?? raw.primary ?? '').trim();
  if (!address) return null;

  const primary = raw.primary?.trim() || address.split(',')[0].trim();
  const secondary =
    raw.secondary?.trim() ??
    (address.startsWith(primary)
      ? address.slice(primary.length).replace(/^,\s*/, '')
      : '');

  return {
    id: raw.id?.trim() || `${address}-${index}`,
    address,
    primary: primary || address,
    secondary
  };
};
