import { useMemo } from 'react';

import { ROUTES } from '@constant/routesPath';
import { useTranslation } from 'react-i18next';
import { matchPath, useLocation } from 'react-router-dom';

export const useRouteHeaderTitle = (fallback = 'Dashboard') => {
  const { pathname } = useLocation();
  const { t } = useTranslation('routes');

  return useMemo(() => {
    for (const [routeKey, route] of Object.entries(ROUTES)) {
      // `undefined` = no title configured (keep searching). Empty string = hide title.
      if (route.headerName === undefined) continue;
      if (matchPath(route.path, pathname)) {
        if (!route.headerName) return '';
        return t(routeKey, { defaultValue: route.headerName });
      }
    }

    return t('DEFAULT', { defaultValue: fallback });
  }, [fallback, pathname, t]);
};
