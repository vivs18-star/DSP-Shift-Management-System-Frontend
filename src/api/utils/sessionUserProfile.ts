import type { SelfProfileDTO } from '@api/types/user.dto';
import type { UserState } from '@redux/ducks/user';

import { formatRoleDisplayName } from '@/helper/roleDisplayName';

type SessionUserIdentity = Pick<
  UserState,
  'id' | 'firstName' | 'lastName' | 'role'
>;

/**
 * True when a signed-in session is missing the identity the app shell needs
 * (id, name or role). That happens when the token survives in encrypted
 * storage but the persisted user profile does not (cleared storage, a stale
 * tab, a session restored from tokens only). Without it the header shows
 * "— | Role: —" and role-based routing falls back to /no-access.
 */
export const needsSessionUserHydration = (
  user: Partial<SessionUserIdentity> | null | undefined
): boolean => {
  if (!user) return true;
  const hasName = Boolean(user.firstName?.trim() || user.lastName?.trim());
  return !user.id || !user.role?.slug || !hasName;
};

const decodeJwtPayload = (token: string): Record<string, unknown> | null => {
  try {
    const segment = token.split('.')[1];
    if (!segment) return null;
    const base64 = segment.replace(/-/g, '+').replace(/_/g, '/');
    const padded = base64.padEnd(
      base64.length + ((4 - (base64.length % 4)) % 4),
      '='
    );
    const payload: unknown = JSON.parse(atob(padded));
    return payload && typeof payload === 'object'
      ? (payload as Record<string, unknown>)
      : null;
  } catch {
    return null;
  }
};

const ROLE_SLUG_LABELS: Record<string, string> = {
  DSP: 'DSP',
  SUPERADMIN: 'SuperAdmin',
  CARE_COORDINATOR: 'Care Coordinator',
  ADMIN: 'Admin',
  FAMILY: 'Family',
  RESPONSIBLE_PARTY: 'Designated Representative'
};

/**
 * The role the API signed into the access token (`role` = slug, `role_id`).
 * Used when the persisted profile lost its role, so role routing does not
 * send a signed-in user to /no-access while (or because) `GET /user/me` has
 * not answered. `GET /user/me` still replaces it with the full profile.
 */
export const sessionRoleFromAccessToken = (
  token: string | null | undefined
): UserState['role'] => {
  if (!token) return null;
  const payload = decodeJwtPayload(token);
  const slug = typeof payload?.role === 'string' ? payload.role.trim() : '';
  if (!slug) return null;
  const roleId = typeof payload?.role_id === 'string' ? payload.role_id : '';
  return {
    id: roleId,
    name: ROLE_SLUG_LABELS[slug.toUpperCase()] ?? slug,
    slug
  };
};

/** The user id the API signed into the access token (`id`). */
export const sessionUserIdFromAccessToken = (
  token: string | null | undefined
): string | null => {
  if (!token) return null;
  const id = decodeJwtPayload(token)?.id;
  return typeof id === 'string' && id ? id : null;
};

/** Full name for the header; falls back to the email so it is never blank. */
export const getProfileDisplayName = (
  user: Partial<Pick<UserState, 'firstName' | 'lastName' | 'email'>> | null
): string => {
  const name = `${user?.firstName?.trim() ?? ''} ${
    user?.lastName?.trim() ?? ''
  }`.trim();
  return name || user?.email?.trim() || '';
};

/** Avatar initials from the name, else the email's first letter. */
export const getProfileInitials = (
  user: Partial<Pick<UserState, 'firstName' | 'lastName' | 'email'>> | null
): string => {
  const initials = `${user?.firstName?.trim()?.[0] ?? ''}${
    user?.lastName?.trim()?.[0] ?? ''
  }`.toUpperCase();
  return initials || (user?.email?.trim()?.[0]?.toUpperCase() ?? '');
};

export type HeaderIdentity = {
  /** Full name, else the email; '' only when nothing at all is known. */
  name: string;
  /** Avatar initials from the name, else the email's first letter. */
  initials: string;
  /** Display label of the role ('' when unknown). */
  role: string;
};

type HeaderIdentitySource = Partial<
  Pick<UserState, 'id' | 'firstName' | 'lastName' | 'email' | 'role' | 'token'>
>;

/**
 * Name, initials and role for the header / mobile sidebar user menu.
 *
 * Reads the Redux user first. When the persisted profile lost its email or
 * role (token restored without the user blob, `GET /user/me` failed or is
 * still pending, e.g. on /no-access) it falls back to the claims the API
 * signed into the session's access token, so the menu never shows
 * "— | Role: —" with an empty avatar for a signed-in user.
 */
export const getHeaderIdentity = (
  user: HeaderIdentitySource | null | undefined
): HeaderIdentity => {
  const token = user?.token ?? null;
  const claims = token ? decodeJwtPayload(token) : null;
  const tokenUserId = typeof claims?.id === 'string' ? claims.id : '';
  // Never show another account's identity from a mismatched token.
  const tokenMatchesUser = !user?.id || !tokenUserId || user.id === tokenUserId;

  const tokenEmail =
    tokenMatchesUser && typeof claims?.email === 'string'
      ? claims.email.trim()
      : '';
  const nameSource = {
    firstName: user?.firstName,
    lastName: user?.lastName,
    email: user?.email?.trim() || tokenEmail
  };

  const userRole = user?.role ?? null;
  const storedRole =
    userRole && (userRole.slug?.trim() || userRole.name?.trim())
      ? userRole
      : null;
  const role =
    storedRole ?? (tokenMatchesUser ? sessionRoleFromAccessToken(token) : null);

  return {
    name: getProfileDisplayName(nameSource),
    initials: getProfileInitials(nameSource),
    role: formatRoleDisplayName(role?.name, role?.slug)
  };
};

/** Maps `GET /user/me` onto the Redux user fields the app shell reads. */
export const sessionUserFromProfile = (
  profile: SelfProfileDTO
): Partial<UserState> => {
  const next: Partial<UserState> = {
    id: profile.id,
    firstName: profile.firstName ?? '',
    lastName: profile.lastName ?? '',
    email: profile.email ?? '',
    role: profile.role
      ? {
          id: profile.role.id,
          name: profile.role.name,
          slug: profile.role.slug
        }
      : null
  };
  if (profile.allowOneToTwoCare !== undefined) {
    next.allowOneToTwoCare = profile.allowOneToTwoCare;
  }
  if (profile.preferredLanguage) {
    next.preferredLanguage = profile.preferredLanguage;
  }
  return next;
};
