# Authentication & Permission Redirect Flow

## Complete Flow Diagram

```
User pastes URL in new tab (e.g. /admin/client-management)
    │
    ▼
┌──────────────────────────┐
│   Redux Persist Rehydrate │
│   (from localStorage)     │
└────────────┬─────────────┘
             │
             ▼
┌──────────────────────────┐     NO      ┌─────────────┐
│   isAuthenticated?        │────────────▶│  /login      │
│   (!!user.token && !!id)  │             └─────────────┘
└────────────┬─────────────┘
             │ YES
             ▼
┌──────────────────────────┐
│  tokenStorage.getToken() │
│  (encrypted in storage)  │
└────────────┬─────────────┘
             │
     ┌───────┴────────┐
     │                 │
     ▼                 ▼
 "Keep me          "Keep me
  signed in"        signed in"
  CHECKED           UNCHECKED
     │                 │
     ▼                 ▼
 localStorage      sessionStorage
 (shared across    (per-tab only)
  all tabs)            │
     │                 │
     │            ┌────┴─────────┐
     │            │              │
     │         Same tab      New tab
     │            │              │
     │         Token ✓       Token = NULL
     │            │              │
     │            │              ▼
     │            │        ┌──────────────┐
     │            │        │ Axios says:   │
     │            │        │ No token!     │
     │            │        │ clearUser()   │
     │            │        │ → /login  ✗   │  ◀── BUG: Should not happen
     │            │        └──────────────┘
     │            │
     ▼            ▼
┌──────────────────────────┐
│  Token found ✓            │
│  API call succeeds        │
│  Permissions loaded       │
└────────────┬─────────────┘
             │
             ▼
┌──────────────────────────┐
│  isRouteAccessible(path)? │
└────────────┬─────────────┘
             │
     ┌───────┴────────┐
     │                 │
     ▼                 ▼
   YES                NO
     │                 │
     ▼                 ▼
┌──────────┐   ┌────────────────────────────────┐
│ Render   │   │  getFirstAccessibleRoute()      │
│ the page │   │  Loop ROUTE_TO_MODULE by        │
│    ✓     │   │  priority, find first           │
└──────────┘   │  where canView = true           │
               └───────────┬────────────────────┘
                           │
                   ┌───────┴────────┐
                   │                 │
                   ▼                 ▼
              Found one          Found NONE
                   │            (zero permissions)
                   │                 │
                   ▼                 ▼
            ┌─────────────┐   ┌─────────────┐
            │ Redirect to  │   │ /no-access   │
            │ that route   │   │ page         │
            │              │   │              │
            │ e.g.         │   │ "Access      │
            │ /admin/      │   │  Restricted" │
            │ client-mgmt  │   │              │
            └─────────────┘   │ [Logout]     │
                               └─────────────┘
```

---

## Permission Redirect Logic

```
Admin visits a BLOCKED page
    │
    ▼
Find first accessible route (by priority):
    │
    1. /admin/dashboard         → DASHBOARD.canView?
    2. /admin/client-management → CLIENTS.canView?
    3. /admin/caregiver-mgmt    → DSP_MANAGEMENT.canView?
    4. /admin/visits            → WORK.canView?
    5. /admin/all-users         → USERS.canView?
    6. /admin/care-coordinators → CARE_COORDINATORS.canView?
    7. /admin/reports           → REPORTS.canView?
    8. /admin/files             → FILES.canView?
    9. /admin/groups            → GROUPS.canView?
   10. /admin/workflows         → WORKFLOWS.canView?
   11. /admin/audit-logs        → AUDIT_LOGS.canView?
   12. /admin/system-settings   → SETTINGS.canView?
    │
    ├─ First canView = true found?
    │       │
    │       ▼
    │   Redirect there ✓
    │
    └─ ALL are false?
            │
            ▼
        /no-access page
        "You have no module access.
         Contact your administrator."
```

---

## Example Scenarios

| Permissions the admin HAS        | First match  | Redirect to                |
| -------------------------------- | ------------ | -------------------------- |
| DASHBOARD + CLIENTS + REPORTS    | #1 DASHBOARD | `/admin/dashboard`         |
| CLIENTS + REPORTS (no dashboard) | #2 CLIENTS   | `/admin/client-management` |
| Only REPORTS                     | #7 REPORTS   | `/admin/reports`           |
| Only SETTINGS                    | #12 SETTINGS | `/admin/system-settings`   |
| Nothing at all                   | No match     | `/no-access`               |

---

## Key Files

| Concern                         | Path                                            |
| ------------------------------- | ----------------------------------------------- |
| Router composition              | `src/router/index.tsx`                          |
| Auth + permission redirect      | `src/router/RouteGuard/AuthenticateRoute.tsx`   |
| Guest-only routes               | `src/router/RouteGuard/UnAuthenticateRoute.tsx` |
| Role lists + path→module        | `src/hooks/useRoleBasedRouting.ts`              |
| Default route after "no access" | `src/config/defaultRoutes.ts`                   |
| Route definitions               | `src/constant/routesPath.tsx`                   |
| Fetch permissions into Redux    | `src/api/auth.ts` (`useMyPermissions`)          |
| HTTP auth + 401/403             | `src/api/BaseApiClient.ts`                      |
| Per-module UI permissions       | `src/hooks/usePermission.ts`                    |
| Token storage                   | `src/api/tokenStorage.ts`                       |
| Redux user slice                | `src/redux/ducks/user.ts`                       |
| Redux persist config            | `src/redux/root.reducer.ts`                     |
