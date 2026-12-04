import Modal from '@lib/Common/Modal';
import clsx from 'clsx';

import type { VideoEmbed } from '@/lib/releaseVideo';

import type { ReleaseUpdateDTO } from '@api/types/release-update.dto';

type Props = {
  activeVideo: ReleaseUpdateDTO | null;
  activeVideoSrc: string | null;
  isVideoLoading: boolean;
  embed: VideoEmbed | null;
  onClose: () => void;
};

const ReleaseVideoModal: React.FC<Props> = ({
  activeVideo,
  activeVideoSrc,
  isVideoLoading,
  embed,
  onClose
}) => {
  const isDocEmbed = embed?.provider === 'scribe';
  const frameClass = isDocEmbed
    ? 'aspect-[16/12] min-h-[480px] w-full'
    : 'aspect-video w-full';

  return (
    <Modal
      isOpen={Boolean(activeVideo)}
      onClose={onClose}
      onBack={onClose}
      backAriaLabel="Back"
      hideCloseButton
      width={isDocEmbed ? 'xl' : 'lg'}
      parentClassName="z-[120]"
      className="!rounded-2xl"
      modalBodyRGClassName="!p-4 sm:!p-5"
      title={activeVideo?.title ?? 'Walkthrough'}
    >
      {activeVideo?.hasVideo ? (
        <div className="flex flex-col gap-3">
          {isVideoLoading ? (
            <div className="flex aspect-video w-full items-center justify-center rounded-xl border border-border bg-muted text-sm text-muted-foreground">
              Loading video…
            </div>
          ) : activeVideoSrc ? (
            <div
              className={clsx(
                'overflow-hidden rounded-xl border border-border',
                isDocEmbed ? 'bg-card' : 'bg-black',
                frameClass
              )}
            >
              {embed ? (
                <iframe
                  title={activeVideo.title}
                  src={embed.url}
                  className="h-full w-full"
                  allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                  allowFullScreen
                />
              ) : (
                <video
                  key={activeVideoSrc}
                  src={activeVideoSrc}
                  controls
                  autoPlay
                  playsInline
                  preload="metadata"
                  className="h-full w-full"
                >
                  Your browser does not support embedded video.
                </video>
              )}
            </div>
          ) : null}
        </div>
      ) : null}
    </Modal>
  );
};

export default ReleaseVideoModal;
