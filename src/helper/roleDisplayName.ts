import { ROLE_NAMES, USER_ROLE } from '@api/types/user.dto';

const LEGACY_RESPONSIBLE_PARTY_LABELS = new Set([
  'responsible party',
  'responsible parties'
]);

/**
 * Normalizes system role labels for UI (legacy DB name → Designated Representative).
 */
export function formatRoleDisplayName(
  name?: string | null,
  slug?: string | null
): string {
  const normalizedSlug = slug?.trim().toUpperCase();
  if (normalizedSlug === USER_ROLE.RESPONSIBLE_PARTY) {
    return ROLE_NAMES.RESPONSIBLE_PARTY;
  }

  const trimmedName = name?.trim();
  if (
    trimmedName &&
    LEGACY_RESPONSIBLE_PARTY_LABELS.has(trimmedName.toLowerCase())
  ) {
    return ROLE_NAMES.RESPONSIBLE_PARTY;
  }

  if (trimmedName) {
    return trimmedName;
  }

  if (
    normalizedSlug &&
    normalizedSlug in ROLE_NAMES &&
    ROLE_NAMES[normalizedSlug as keyof typeof ROLE_NAMES]
  ) {
    return ROLE_NAMES[normalizedSlug as keyof typeof ROLE_NAMES];
  }

  if (normalizedSlug === USER_ROLE.RESPONSIBLE_PARTY) {
    return ROLE_NAMES.RESPONSIBLE_PARTY;
  }

  if (!normalizedSlug) {
    return trimmedName ?? '';
  }

  return normalizedSlug
    .toLowerCase()
    .split(/[_\s-]+/)
    .filter(Boolean)
    .map((part) => `${part.charAt(0).toUpperCase()}${part.slice(1)}`)
    .join(' ');
}
