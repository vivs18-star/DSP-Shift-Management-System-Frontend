import type { SelfProfileDTO } from '@api/types/user.dto';
import type { UserState } from '@redux/ducks/user';

/**
 * A signed-in session can reach the route guard without a role in Redux: the token is
 * restored from encrypted storage while the persisted user blob is empty or stale (a
 * cleared `persist:` key, a session started in another tab, an older app version).
 * Routing on that missing role sent every alias (e.g. `/clients`) and dashboard escape
 * to "Access Restricted", so the guard loads the role from `GET /user/me` first.
 */
export const needsSessionRoleHydration = (
  user: Pick<UserState, 'role'> | null | undefined
): boolean => !user?.role?.slug?.trim();

/**
 * The Redux patch for a `GET /user/me` profile, or `null` when the profile carries no
 * role (an account with genuinely no role keeps routing to Access Restricted).
 */
export const sessionUserFromProfile = (
  profile: Partial<SelfProfileDTO> | null | undefined
): Partial<UserState> | null => {
  const role = profile?.role;
  if (!profile?.id || !role?.slug?.trim()) return null;

  return {
    id: profile.id,
    ...(profile.firstName !== undefined && { firstName: profile.firstName }),
    ...(profile.lastName !== undefined && { lastName: profile.lastName }),
    ...(profile.email !== undefined && { email: profile.email }),
    role: { id: role.id, name: role.name, slug: role.slug }
  };
};
