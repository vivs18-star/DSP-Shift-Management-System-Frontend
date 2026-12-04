import { currentUser } from '@redux/ducks/user';
import { resolveClientsAliasPath } from '@router/utils/clientsAliasRoute';
import { useSelector } from 'react-redux';
import { Navigate, useParams } from 'react-router-dom';

/** `/clients`, `/clients/:id`, `/dsp/clients(/:id)` → the role's client pages. */
const ClientsAliasRedirect = () => {
  const { id } = useParams<{ id?: string }>();
  const user = useSelector(currentUser);

  return (
    <Navigate to={resolveClientsAliasPath(user?.role?.slug, id)} replace />
  );
};

export default ClientsAliasRedirect;
