import type { UserState } from '@redux/ducks/user';

/** Claims the API signs into the access token (`auth.service.ts` → `issueLoginResponse`). */
export type SessionTokenClaims = {
  id?: string;
  email?: string;
  roleSlug?: string;
  roleId?: string;
};

const readString = (value: unknown): string | undefined =>
  typeof value === 'string' && value.trim() ? value.trim() : undefined;

/** Decodes the JWT payload (base64url) without verifying it; null when unreadable. */
export const decodeSessionTokenClaims = (
  token: string | null | undefined
): SessionTokenClaims | null => {
  if (!token) return null;
  const segment = token.split('.')[1];
  if (!segment) return null;

  try {
    const base64 = segment.replace(/-/g, '+').replace(/_/g, '/');
    const padded = base64.padEnd(
      base64.length + ((4 - (base64.length % 4)) % 4),
      '='
    );
    const payload = JSON.parse(atob(padded)) as Record<string, unknown>;
    if (!payload || typeof payload !== 'object') return null;

    return {
      id: readString(payload.id),
      email: readString(payload.email),
      roleSlug: readString(payload.role),
      roleId: readString(payload.role_id)
    };
  } catch {
    return null;
  }
};

/**
 * When a session is restored from token storage but the persisted Redux user lost its
 * identity (no id / no role), every role-gated route resolves to `/no-access` and the
 * header shows a blank role. The access token still carries the user id, email and
 * role slug, so this returns the fields to fill back in. Returns null when nothing is
 * missing, the token is unreadable, or it belongs to a different user.
 */
export const getUserPatchFromToken = (
  token: string | null | undefined,
  user: Pick<UserState, 'id' | 'email' | 'role'>
): Partial<UserState> | null => {
  const claims = decodeSessionTokenClaims(token);
  if (!claims) return null;

  if (user.id && claims.id && user.id !== claims.id) return null;

  const patch: Partial<UserState> = {};

  if (!user.id && claims.id) patch.id = claims.id;
  if (!user.email && claims.email) patch.email = claims.email;
  if (!user.role?.slug && claims.roleSlug) {
    patch.role = {
      id: user.role?.id || claims.roleId || '',
      name: user.role?.name || '',
      slug: claims.roleSlug
    };
  }

  return Object.keys(patch).length > 0 ? patch : null;
};
