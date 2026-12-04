/** Keep fields the short client list does not send, such as care-plan labels. */
export function mergeCachedPatient<T extends Record<string, unknown>>(
  existing: T | null | undefined,
  incoming: T
): T {
  if (!existing) return incoming;
  return { ...existing, ...incoming };
}

/** Normalize patient-list payloads from optionsOnly or paginated list shapes. */
export function normalizePatientListPayload(raw: unknown): Array<{
  id?: string;
  firstName?: string;
  lastName?: string;
  address?: string;
}> {
  type PatientRow = {
    id?: string;
    firstName?: string;
    lastName?: string;
    address?: string;
  };

  if (!raw) return [];
  if (Array.isArray(raw)) return raw as PatientRow[];
  if (typeof raw === 'object') {
    const obj = raw as Record<string, unknown>;
    if (Array.isArray(obj.data)) {
      return obj.data as PatientRow[];
    }
    if (Array.isArray(obj.rows)) {
      return obj.rows as PatientRow[];
    }
  }
  return [];
}
