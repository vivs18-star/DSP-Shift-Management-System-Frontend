const LOGIN_PATH = '/login';

/** Legacy admin entry point, kept only so old bookmarks redirect to {@link LOGIN_PATH}. */
const LEGACY_ADMIN_LOGIN_PATH = '/admin/login';

/**
 * App paths that must stay usable without an RiverGrand login session
 * (shared links, invite set-password, public training).
 */
const GUEST_APP_PATH_PREFIXES = [
  '/medication-support/',
  '/set-password/',
  '/training/dsp',
  // Developer Portal has its own session (separate token), never the DSP login.
  '/developer/'
] as const;

export function isGuestAppPath(pathname: string): boolean {
  const path = pathname.split(/[?#]/)[0] || '/';
  return GUEST_APP_PATH_PREFIXES.some(
    (prefix) => path === prefix.replace(/\/$/, '') || path.startsWith(prefix)
  );
}

export { LEGACY_ADMIN_LOGIN_PATH, LOGIN_PATH };
