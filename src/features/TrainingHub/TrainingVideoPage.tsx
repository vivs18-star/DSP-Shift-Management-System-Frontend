import { useEffect, useMemo, useState } from 'react';

import {
  trainingMediaLookupId,
  useGetTrainingHubDetail,
  useGetTrainingHubMedia
} from '@api/trainingHub';
import { ROUTES } from '@constant/routesPath';
import { useHelpChat } from '@features/help-chat/HelpChatProvider';
import Button from '@lib/Common/Button';
import { currentUser } from '@redux/ducks/user';
import { useTranslation } from 'react-i18next';
import { useSelector } from 'react-redux';
import { Link, useParams } from 'react-router-dom';

import TrainingHubErrorBoundary from './components/TrainingHubErrorBoundary';
import TrainingVideoView from './components/TrainingVideoView';
import {
  toTrainingContentDetail,
  toTrainingMedia
} from './utils/normalizeTrainingContent';

/**
 * Longest the page shows "Loading…" (#1077). The detail lookup is bounded in
 * the API layer, but a slow detail request followed by the catalog fallback
 * (and a retry) can still take far longer than anyone waits; past this point
 * the page shows its "Content unavailable" state with Try again, and still
 * renders the video if the lookup answers later.
 */
export const TRAINING_VIDEO_LOADING_DEADLINE_MS = 10_000;

const TrainingVideoPage = () => {
  const { id = '' } = useParams<{ id: string }>();
  const { t } = useTranslation(['trainingHubLearner', 'trainingHub']);
  const { openDrawer } = useHelpChat();
  const user = useSelector(currentUser);
  const {
    data: rawData,
    isLoading,
    refetch,
    isFetching
  } = useGetTrainingHubDetail(id, true, 'VIDEO');
  // An odd payload (a null row, a field of another type) used to throw while
  // rendering and blank the whole page (#1108): render only what we can.
  const data = useMemo(() => toTrainingContentDetail(rawData), [rawData]);
  // The media endpoint is asked with the resolved content id only, never a
  // position link such as `/training/videos/1` (#1054).
  const mediaId = trainingMediaLookupId(data);
  const { data: rawMedia } = useGetTrainingHubMedia(
    mediaId,
    Boolean(mediaId)
  );
  const media = useMemo(() => toTrainingMedia(rawMedia), [rawMedia]);
  const [attempt, setAttempt] = useState(0);

  // The deadline belongs to one id and one attempt: a new id or Try again
  // starts a fresh one.
  const deadlineKey = `${id}:${attempt}`;
  const [timedOutKey, setTimedOutKey] = useState<string | null>(null);
  const loadingTimedOut = timedOutKey === deadlineKey;

  useEffect(() => {
    if (!isLoading) return undefined;
    const timer = setTimeout(
      () => setTimedOutKey(deadlineKey),
      TRAINING_VIDEO_LOADING_DEADLINE_MS
    );
    return () => clearTimeout(timer);
  }, [isLoading, deadlineKey]);

  const retry = () => {
    setAttempt((run) => run + 1);
    void refetch();
  };

  if (data) {
    // Keyed on the content id so a new video (or Try again in the fallback)
    // starts from a clean player; a render failure stays inside the content
    // area with a retry instead of blanking the page (#1108).
    return (
      <TrainingHubErrorBoundary key={data.id}>
        <TrainingVideoView
          data={data}
          media={media}
          userId={user?.id ?? ''}
        />
      </TrainingHubErrorBoundary>
    );
  }

  if (isLoading && !loadingTimedOut) {
    return (
      <p
        role="status"
        aria-live="polite"
        className="p-6 text-sm text-muted-foreground"
      >
        Loading…
      </p>
    );
  }

  // Errors, the loading deadline and a paused (offline) lookup can all be
  // retried; only a page without an id has nothing to try again.
  const canRetry = Boolean(id);

  return (
    <div
      className="mx-auto flex max-w-3xl flex-col gap-4 p-6"
      data-testid="training-video-unavailable"
    >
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
        {canRetry ? (
          <Button
            type="button"
            variant="outline"
            title={t('actions.retry')}
            onClick={retry}
            isLoading={isFetching && !loadingTimedOut}
            className="cursor-pointer"
          />
        ) : null}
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
};

export default TrainingVideoPage;
