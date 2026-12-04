export const MEDICATION_SUPPORT_QUERY_KEYS = {
  access: (patientId: string) =>
    ['medication-support', 'access', patientId] as const,
  entries: (patientId: string, date?: string) =>
    ['medication-support', 'entries', patientId, date ?? 'today'] as const,
  /** Without `date` this is the prefix of every day's key (used to invalidate). */
  publicToday: (accessToken: string, date?: string) =>
    date
      ? (['medication-support', 'public-today', accessToken, date] as const)
      : (['medication-support', 'public-today', accessToken] as const)
};
