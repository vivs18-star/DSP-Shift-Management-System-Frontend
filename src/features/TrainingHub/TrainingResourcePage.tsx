import {
  useGetTrainingHubDetail,
  useGetTrainingHubMedia
} from '@api/trainingHub';
import { ROUTES } from '@constant/routesPath';
import { useHelpChat } from '@features/help-chat/HelpChatProvider';
import Button from '@lib/Common/Button';
import { useTranslation } from 'react-i18next';
import { Link, useParams } from 'react-router-dom';

import TrainingResourceView from './components/TrainingResourceView';

const TrainingResourcePage = () => {
  const { id = '' } = useParams<{ id: string }>();
  const { t } = useTranslation(['trainingHubLearner', 'trainingHub']);
  const { openDrawer } = useHelpChat();
  const { data, isError, isLoading } = useGetTrainingHubDetail(id);
  const { data: media } = useGetTrainingHubMedia(id, Boolean(id));

  if (isLoading) {
    return <p className="p-6 text-sm text-muted-foreground">Loading…</p>;
  }

  if (isError || !data) {
    return (
      <div className="mx-auto flex max-w-3xl flex-col gap-4 p-6">
        <h1 className="text-xl font-semibold">
          {t('support.unavailableTitle')}
        </h1>
        <p className="text-sm text-muted-foreground">
          {t('support.unavailableBody')}
        </p>
        <div className="flex flex-wrap gap-2">
          <Link
            to={ROUTES.TRAINING_HUB.path}
            className="inline-flex h-10 cursor-pointer items-center rounded-lg border border-border px-4 text-sm font-semibold"
          >
            {t('actions.backToHub')}
          </Link>
          <Button
            type="button"
            variant="outline"
            title={t('actions.openSupport')}
            onClick={() => openDrawer()}
            className="cursor-pointer"
          />
        </div>
      </div>
    );
  }

  return <TrainingResourceView data={data} media={media} />;
};

export default TrainingResourcePage;
