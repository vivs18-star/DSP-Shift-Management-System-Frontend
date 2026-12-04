import { useEffect, useMemo, useRef, useState } from 'react';

import { useGetTrainingHubMedia } from '@api/trainingHub';
import Icon, { type IconNameType } from '@lib/Common/Icon';
import clsx from 'clsx';

import type {
  TrainingContentDTO,
  TrainingMediaDTO
} from '@api/types/trainingHub.dto';

const TYPE_ICON: Record<TrainingContentDTO['contentType'], IconNameType> = {
  VIDEO: 'circleplay',
  SELF_GUIDED: 'graduationcap',
  SOP_GUIDE: 'filetext',
  QUICK_RESOURCE: 'link'
};

/** True when URL is likely a direct video file (not YouTube/Vimeo page). */
export function isDirectVideoSource(url: string | null | undefined): boolean {
  if (!url) return false;
  try {
    const parsed = new URL(url);
    if (/youtube\.com|youtu\.be|vimeo\.com/i.test(parsed.hostname)) {
      return false;
    }
  } catch {
    return false;
  }
  return true;
}

type Props = {
  item: TrainingContentDTO;
  className?: string;
  iconClassName?: string;
  /**
   * Admin preview: media resolved from the preview endpoint. The learner
   * media endpoint only serves published content, so it is not called.
   */
  preview?: boolean;
  previewMedia?: TrainingMediaDTO | null;
};

const TrainingHubCardThumb = ({
  item,
  className,
  iconClassName,
  preview = false,
  previewMedia
}: Props) => {
  const isVideo = item.contentType === 'VIDEO';
  const listCandidate = item.mediaUrl || item.externalUrl || null;
  const needsMediaFetch =
    !preview &&
    isVideo &&
    Boolean(item.assetFileId) &&
    (!listCandidate || !isDirectVideoSource(listCandidate));

  const { data: learnerMedia } = useGetTrainingHubMedia(
    item.id,
    needsMediaFetch
  );
  const media = preview ? previewMedia : learnerMedia;

  const sourceUrl = useMemo(() => {
    if (!isVideo) return null;
    const mime = media?.mimeType || item.mediaMimeType;
    if (mime && !mime.startsWith('video/')) return null;
    const raw =
      media?.url || item.mediaUrl || media?.externalUrl || item.externalUrl;
    if (!raw || !isDirectVideoSource(raw)) return null;
    return raw;
  }, [
    isVideo,
    media?.url,
    media?.externalUrl,
    media?.mimeType,
    item.mediaUrl,
    item.externalUrl,
    item.mediaMimeType
  ]);

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const [poster, setPoster] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);
  const [frameReady, setFrameReady] = useState(false);

  useEffect(() => {
    setPoster(null);
    setFailed(false);
    setFrameReady(false);
  }, [sourceUrl]);

  useEffect(() => {
    const video = videoRef.current;
    if (!video || !sourceUrl) return;

    let cancelled = false;

    const paintFrame = () => {
      if (cancelled) return;
      setFrameReady(true);
      try {
        if (!video.videoWidth || !video.videoHeight) return;
        const canvas = document.createElement('canvas');
        canvas.width = video.videoWidth;
        canvas.height = video.videoHeight;
        const ctx = canvas.getContext('2d');
        if (!ctx) return;
        ctx.drawImage(video, 0, 0);
        const dataUrl = canvas.toDataURL('image/jpeg', 0.72);
        if (!cancelled) setPoster(dataUrl);
      } catch {
        // Canvas may be tainted; video element still displays the frame.
      }
    };

    const seekToPreview = () => {
      try {
        if (video.currentTime < 0.05) {
          video.currentTime = 0.15;
        } else {
          paintFrame();
        }
      } catch {
        paintFrame();
      }
    };

    const onError = () => {
      if (!cancelled) setFailed(true);
    };

    video.addEventListener('loadeddata', seekToPreview);
    video.addEventListener('seeked', paintFrame);
    video.addEventListener('error', onError);

    if (video.readyState >= 2) seekToPreview();

    return () => {
      cancelled = true;
      video.removeEventListener('loadeddata', seekToPreview);
      video.removeEventListener('seeked', paintFrame);
      video.removeEventListener('error', onError);
    };
  }, [sourceUrl]);

  const showMedia = Boolean(sourceUrl) && !failed;
  const showOverlay = showMedia && (Boolean(poster) || frameReady);

  return (
    <div
      className={clsx(
        'relative flex items-center justify-center overflow-hidden rounded-xl bg-dsp-hub-accent-surface',
        className
      )}
      aria-hidden
    >
      {showMedia ? (
        <>
          {poster ? (
            <img
              src={poster}
              alt=""
              className="absolute inset-0 h-full w-full object-cover"
            />
          ) : null}
          <video
            ref={videoRef}
            key={sourceUrl}
            src={sourceUrl!}
            muted
            playsInline
            preload="auto"
            className={clsx(
              'absolute inset-0 h-full w-full object-cover',
              poster ? 'opacity-0' : frameReady ? 'opacity-100' : 'opacity-0'
            )}
          />
        </>
      ) : null}

      <span
        className={clsx(
          'relative z-[1] flex items-center justify-center rounded-full',
          showOverlay ? 'bg-black/40 p-2.5 shadow-sm' : 'bg-transparent'
        )}
      >
        <Icon
          name={TYPE_ICON[item.contentType]}
          className={clsx(
            'icon-wrapper',
            showOverlay
              ? 'h-7 w-7 stroke-white'
              : clsx('h-8 w-8 stroke-dsp-hub-link', iconClassName)
          )}
        />
      </span>
    </div>
  );
};

export default TrainingHubCardThumb;
