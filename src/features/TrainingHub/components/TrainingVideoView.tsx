import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

import { ROUTES } from '@constant/routesPath';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';

import { formatDate } from '@/helper/dateUtils';

import { trainingVideoSources } from '../utils/trainingVideoSource';
import {
  clearVideoWatchProgress,
  getVideoWatchProgress,
  isVideoWatchComplete,
  saveVideoWatchProgress
} from '../utils/videoWatchProgress';

import type {
  TrainingContentDTO,
  TrainingMediaDTO
} from '@api/types/trainingHub.dto';

export const TRAINING_BACK_LINK_CLASS =
  'w-fit cursor-pointer text-sm font-semibold text-dsp-link underline-offset-2 hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2';

/**
 * "Back to Training Hub" link. In preview it renders inert so the admin's
 * open form is never unmounted by a navigation.
 */
export const TrainingBackToHub = ({ preview }: { preview?: boolean }) => {
  const { t } = useTranslation(['trainingHubLearner']);
  if (preview) {
    return (
      <span className={TRAINING_BACK_LINK_CLASS} aria-disabled="true">
        {t('actions.backToHub')}
      </span>
    );
  }
  return (
    <Link to={ROUTES.TRAINING_HUB.path} className={TRAINING_BACK_LINK_CLASS}>
      {t('actions.backToHub')}
    </Link>
  );
};

type Props = {
  data: TrainingContentDTO;
  media?: TrainingMediaDTO | null;
  /** Watch-progress tracking is skipped when previewing. */
  userId?: string;
  preview?: boolean;
};

/** Learner training video layout, shared by the page and the admin preview. */
const TrainingVideoView = ({ data, media, userId = '', preview }: Props) => {
  const { t } = useTranslation(['trainingHubLearner', 'trainingHub']);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const id = data.id;
  // Every URL the API gave us for this video, best first: the signed media
  // URL, the one on the content row, then the external link. When the
  // browser cannot load one (an expired signature, a page link) the player
  // moves on to the next instead of sitting on an empty frame (#1054).
  const sources = useMemo(
    () =>
      trainingVideoSources([
        media?.url,
        data.mediaUrl,
        media?.externalUrl,
        data.externalUrl
      ]),
    [media?.url, data.mediaUrl, media?.externalUrl, data.externalUrl]
  );
  const sourcesKey = sources.map((source) => source.url).join('\n');
  const [failedKey, setFailedKey] = useState<{
    key: string;
    count: number;
  }>({ key: sourcesKey, count: 0 });
  const failedCount = failedKey.key === sourcesKey ? failedKey.count : 0;
  const current = sources[failedCount];
  const src = current?.kind === 'file' ? current.url : undefined;
  const onVideoError = useCallback(() => {
    setFailedKey((prev) => ({
      key: sourcesKey,
      count: (prev.key === sourcesKey ? prev.count : 0) + 1
    }));
  }, [sourcesKey]);
  const captions = media?.captionsUrl || data.captionsUrl || undefined;
  const mime =
    (typeof media?.mimeType === 'string' && media.mimeType) ||
    (typeof data.mediaMimeType === 'string' && data.mediaMimeType) ||
    '';
  // Only set type when it's a real video MIME — octet-stream / empty breaks playback.
  const videoType = mime.startsWith('video/') ? mime : undefined;
  const trackProgress = !preview && Boolean(userId);

  useEffect(() => {
    const video = videoRef.current;
    if (!video || !src || !trackProgress || !id) return;

    const persist = () => {
      saveVideoWatchProgress(userId, id, video.currentTime, video.duration);
    };

    const restore = () => {
      const saved = getVideoWatchProgress(userId, id);
      if (!saved) return;
      const duration = video.duration || saved.durationSeconds;
      if (
        !Number.isFinite(duration) ||
        duration <= 0 ||
        isVideoWatchComplete(saved.positionSeconds, duration)
      ) {
        return;
      }
      if (saved.positionSeconds > 0 && saved.positionSeconds < duration - 1) {
        try {
          video.currentTime = saved.positionSeconds;
        } catch {
          // Some browsers reject seek before enough data is buffered.
        }
      }
    };

    let lastWrite = 0;
    const onTimeUpdate = () => {
      const now = Date.now();
      if (now - lastWrite < 2500) return;
      lastWrite = now;
      persist();
    };

    const onEnded = () => {
      clearVideoWatchProgress(userId, id);
    };

    const onHidden = () => {
      if (document.visibilityState === 'hidden') persist();
    };

    video.addEventListener('loadedmetadata', restore);
    video.addEventListener('timeupdate', onTimeUpdate);
    video.addEventListener('pause', persist);
    video.addEventListener('ended', onEnded);
    window.addEventListener('pagehide', persist);
    document.addEventListener('visibilitychange', onHidden);

    if (video.readyState >= 1) restore();

    return () => {
      persist();
      video.removeEventListener('loadedmetadata', restore);
      video.removeEventListener('timeupdate', onTimeUpdate);
      video.removeEventListener('pause', persist);
      video.removeEventListener('ended', onEnded);
      window.removeEventListener('pagehide', persist);
      document.removeEventListener('visibilitychange', onHidden);
    };
  }, [id, src, trackProgress, userId]);

  return (
    <div className="mx-auto flex w-full max-w-4xl flex-col gap-4 p-4 sm:p-6">
      <TrainingBackToHub preview={preview} />
      <h1 className="text-2xl font-semibold text-foreground">{data.title}</h1>
      <p className="text-sm text-muted-foreground">{data.shortDescription}</p>
      <p className="text-xs text-muted-foreground">
        {t('meta.owner')}: {data.ownerName} · {t('meta.updated')}:{' '}
        {typeof data.contentUpdatedAt === 'string' && data.contentUpdatedAt
          ? formatDate(data.contentUpdatedAt.slice(0, 10))
          : '—'}{' '}
        · {t('meta.category')}:{' '}
        {data.category ? t(`trainingHub:categories.${data.category}`) : '—'}
      </p>
      {current?.kind === 'embed' ? (
        <iframe
          key={current.embedUrl}
          title={data.title}
          src={current.embedUrl}
          allow="accelerometer; autoplay; clipboard-write; encrypted-media; fullscreen; gyroscope; picture-in-picture"
          allowFullScreen
          className="aspect-video w-full rounded-xl border-0 bg-black"
        />
      ) : src ? (
        <video
          ref={videoRef}
          key={src}
          controls
          playsInline
          preload="metadata"
          className="aspect-video w-full rounded-xl bg-black"
          src={src}
          onError={onVideoError}
        >
          {videoType ? <source src={src} type={videoType} /> : null}
          {captions ? (
            <track kind="captions" src={captions} default label="Captions" />
          ) : null}
        </video>
      ) : (
        <div className="flex flex-col gap-2">
          <p className="text-sm text-muted-foreground">
            {t('support.unavailableBody')}
          </p>
          {sources[0] ? (
            <a
              href={sources[0].url}
              target="_blank"
              rel="noreferrer"
              className="inline-flex h-10 w-fit cursor-pointer items-center rounded-lg border border-border px-4 text-sm font-semibold text-foreground"
            >
              {t('actions.open')}
            </a>
          ) : null}
        </div>
      )}
    </div>
  );
};

export default TrainingVideoView;
