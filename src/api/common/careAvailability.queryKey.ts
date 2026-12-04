export const careAvailabilityKeys = {
  /** Prefix shared by every care-availability query (self and per-DSP). */
  all: () => ['care-availability'] as const,
  me: () => ['care-availability', 'me'] as const,
  byId: (id: string) => ['care-availability', id] as const
};
