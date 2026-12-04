import { getDefaultRouteByRole } from '@config/defaultRoutes';
import { ROUTES } from '@constant/routesPath';
import { currentUser } from '@redux/ducks/user';
import { useSelector } from 'react-redux';
import { Navigate } from 'react-router-dom';

const Root = () => {
  const { token, id, role } = useSelector(currentUser);
  const roleSlug = role?.slug?.toUpperCase();
  const isAuthenticated = !!token && !!id;

  if (!isAuthenticated) {
    return <Navigate to={ROUTES.LOGIN.path} replace />;
  }

  return <Navigate to={getDefaultRouteByRole(roleSlug ?? '')} replace />;
};

export default Root;
