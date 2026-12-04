// ** Packages **
import Error from '@lib/Common/ErrorBoundary/Error';
import { useRouteError } from 'react-router-dom';

interface ErrorElementProps {
  path?: string;
}

export const ErrorElement: React.FC<ErrorElementProps> = ({ path }) => {
  const error = useRouteError();

  return error ? <Error path={path} /> : null;
};

export default ErrorElement;
