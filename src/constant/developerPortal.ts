/** Developer Portal screens live under `/developer` in this SPA. */
export const DEVELOPER_PORTAL_PATHS = {
  LOGIN: '/developer/login',
  REGISTER: '/developer/register',
  OVERVIEW: '/developer',
  ADMIN_USERS: '/developer/admin/users'
} as const;

/** Backend prefix for every Developer Portal endpoint (under `${BASE_URL}/api`). */
export const DEVELOPER_PORTAL_API_PATH = '/developer-portal';
