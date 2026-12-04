export const UNITY_ADMIN_CLIENT_LABEL = 'Unity Admin';

export function isUnityAdminClientLabel(label?: string | null): boolean {
  return Boolean(label?.toLowerCase().includes('unity admin'));
}

export function isUnityAdminClientName(
  firstName?: string | null,
  lastName?: string | null
): boolean {
  return isUnityAdminClientLabel(`${firstName ?? ''} ${lastName ?? ''}`.trim());
}

export function findUnityAdminClientId(
  options: Array<{ value: string; label: string }>
): string | null {
  const match = options.find((opt) => isUnityAdminClientLabel(opt.label));
  return match?.value ?? null;
}

/** Regular client picker should not list the system Unity Admin client. */
export function filterRegularClientOptions<
  T extends { value: string; label: string }
>(options: T[]): T[] {
  return options.filter((opt) => !isUnityAdminClientLabel(opt.label));
}
