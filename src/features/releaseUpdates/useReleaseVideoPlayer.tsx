import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

import { useMarkReleaseUpdateViewed } from '@api/release-updates';
import { releaseUpdateRepository } from '@api/repositories/release-update';

import { showToast } from '@/helper';
import { toTrustedVideoEmbed } from '@/lib/releaseVideo';

import type { ReleaseUpdateDTO } from '@api/types/release-update.dto';

type Options = {
  /** Lets the caller reflect the viewed/watched flip in its own local list. */
  onWatched?: (updateId: string) => void;
  /**
   * Admin preview: plays the video exactly as learners see it, but never
   * marks it viewed/watched. Uploaded videos stream from the admin preview
   * read path, so unpublished releases play too.
   */
  preview?: boolean;
  /**
   * Preview only: a video file picked in the form but not uploaded yet.
   * It plays from a local object URL so unsaved edits can be previewed.
   */
  getPreviewFile?: (updateId: string) => File | undefined;
};

/**
 * Loads a release walkthrough and marks it watched. Callers render
 * `ReleaseVideoModal` with the returned props so this file stays hook-only
 * (Vite Fast Refresh cannot refresh a module that mixes a hook export with JSX).
 */
export function useReleaseVideoPlayer({
  onWatched,
  preview = false,
  getPreviewFile
}: Options = {}) {
  const [activeVideo, setActiveVideo] = useState<ReleaseUpdateDTO | null>(null);
  const [activeVideoSrc, setActiveVideoSrc] = useState<string | null>(null);
  const [isVideoLoading, setIsVideoLoading] = useState(false);
  const videoRequestRef = useRef(0);

  const { mutate: markViewed } = useMarkReleaseUpdateViewed();

  useEffect(
    () => () => {
      if (activeVideoSrc?.startsWith('blob:')) {
        URL.revokeObjectURL(activeVideoSrc);
      }
    },
    [activeVideoSrc]
  );

  const closeVideo = useCallback(() => {
    videoRequestRef.current += 1;
    setActiveVideo(null);
    setActiveVideoSrc(null);
    setIsVideoLoading(false);
  }, []);

  /** Cancels any in-flight load, e.g. when the user logs out mid-request. */
  const resetVideo = closeVideo;

  const playVideo = useCallback(
    async (item: ReleaseUpdateDTO) => {
      const requestId = videoRequestRef.current + 1;
      videoRequestRef.current = requestId;
      const localFile = preview ? getPreviewFile?.(item.id) : undefined;
      setActiveVideo(item);
      setActiveVideoSrc(null);
      setIsVideoLoading(!localFile && item.videoUploaded);

      try {
        if (localFile) {
          setActiveVideoSrc(URL.createObjectURL(localFile));
        } else if (item.videoUploaded) {
          const blob = preview
            ? await releaseUpdateRepository.getAdminPreviewVideoBlob(item.id)
            : await releaseUpdateRepository.getUploadedVideoBlob(item.id);
          if (videoRequestRef.current !== requestId) return;
          setActiveVideoSrc(URL.createObjectURL(blob));
        } else {
          if (videoRequestRef.current !== requestId) return;
          setActiveVideoSrc(item.videoUrl);
        }
      } catch {
        if (videoRequestRef.current !== requestId) return;
        showToast('The walkthrough video could not be loaded.', 'ERROR');
        setActiveVideo(null);
        setActiveVideoSrc(null);
        return;
      } finally {
        if (videoRequestRef.current === requestId) {
          setIsVideoLoading(false);
        }
      }

      // Previews never write read receipts.
      if (preview) return;

      markViewed(
        { id: item.id, watched: true },
        { onSuccess: () => onWatched?.(item.id) }
      );
    },
    [getPreviewFile, markViewed, onWatched, preview]
  );

  const embed = useMemo(() => {
    if (!activeVideoSrc || activeVideo?.videoUploaded) return null;
    return toTrustedVideoEmbed(activeVideoSrc);
  }, [activeVideo?.videoUploaded, activeVideoSrc]);

  return {
    playVideo,
    closeVideo,
    resetVideo,
    activeVideo,
    activeVideoSrc,
    isVideoLoading,
    embed
  };
}
