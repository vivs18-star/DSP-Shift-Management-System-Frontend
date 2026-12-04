import { developerPortalTokenStorage } from '@api/developerPortalTokenStorage';
import { DEVELOPER_PORTAL_PATHS } from '@constant/developerPortal';
import DeveloperLogin from '@features/DeveloperPortal/Components/DeveloperLogin';
import { Navigate } from 'react-router-dom';

export default function DeveloperLoginPage() {
  if (developerPortalTokenStorage.hasToken()) {
    return <Navigate to={DEVELOPER_PORTAL_PATHS.OVERVIEW} replace />;
  }
  return <DeveloperLogin />;
}
