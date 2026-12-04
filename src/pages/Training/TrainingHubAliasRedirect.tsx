import { currentUser } from '@redux/ducks/user';
import {
  type TrainingHubAliasKind,
  resolveTrainingHubAliasPath
} from '@router/utils/trainingHubAliasRoute';
import { useSelector } from 'react-redux';
import { Navigate, useParams } from 'react-router-dom';

type Props = { kind?: TrainingHubAliasKind };

/**
 * `/training-hub`, `/training-hub/videos/:id`, `/training-hub/resources/:id`
 * → the role's Training Hub pages (#1047).
 */
const TrainingHubAliasRedirect = ({ kind = 'hub' }: Props) => {
  const { id } = useParams<{ id?: string }>();
  const user = useSelector(currentUser);

  return (
    <Navigate
      to={resolveTrainingHubAliasPath(user?.role?.slug, kind, id)}
      replace
    />
  );
};

export default TrainingHubAliasRedirect;
