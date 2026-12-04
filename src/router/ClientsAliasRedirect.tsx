import { ROUTES } from '@constant/routesPath';
import { currentUser } from '@redux/ducks/user';
import { useSelector } from 'react-redux';
import { Navigate, useParams } from 'react-router-dom';

import { getClientsAliasPath } from './utils/recoveryRoutes';

/**
 * `/clients` and `/clients/:id` used to fall through to the 404 page. They now forward
 * to the clients list (or client detail) of the app the signed-in role uses.
 */
const ClientsAliasRedirect = () => {
  const { token, id, role } = useSelector(currentUser);
  const { id: clientId } = useParams<{ id?: string }>();
  const isAuthenticated = !!token && !!id;

  if (!isAuthenticated) {
    return <Navigate to={ROUTES.LOGIN.path} replace />;
  }

  return <Navigate to={getClientsAliasPath(role?.slug, clientId)} replace />;
};

export default ClientsAliasRedirect;
