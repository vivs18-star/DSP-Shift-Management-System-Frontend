import { ROUTES } from '@constant/routesPath';
import { Navigate, useLocation } from 'react-router-dom';

/**
 * `/admin/system-settings` used to fall through to the 404 page (#1075). It forwards to
 * the System Settings screen (`/admin/settings`), keeping `?tab=…` and any hash, so the
 * destination's own role / SETTINGS permission check still applies.
 */
const SystemSettingsAliasRedirect = () => {
  const { search, hash } = useLocation();

  return (
    <Navigate
      to={{ pathname: ROUTES.ADMIN_SYSTEM_SETTINGS.path, search, hash }}
      replace
    />
  );
};

export default SystemSettingsAliasRedirect;
