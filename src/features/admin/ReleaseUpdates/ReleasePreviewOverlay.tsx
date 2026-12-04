import { useCallback } from 'react';

import ReleasePageSection from '@features/releaseUpdates/ReleasePageSection';
import ReleasePopupSection from '@features/releaseUpdates/ReleasePopupSection';
import ReleaseVideoModal from '@features/releaseUpdates/ReleaseVideoModal';
import { useReleaseVideoPlayer } from '@features/releaseUpdates/useReleaseVideoPlayer';
import Modal from '@lib/Common/Modal';

import type { ReleaseDTO } from '@api/types/release-update.dto';

type Props = {
  isOpen: boolean;
  /** Closes the preview; the release form underneath keeps its edits. */
  onBack: () => void;
  release: ReleaseDTO;
  /** Video files picked in the form but not uploaded yet, by preview update id. */
  filesById: Record<string, File>;
};

/**
 * Admin preview of a release notification: renders the real What's New popup
 * block and /whats-new page block, and plays walkthroughs in the real
 * `ReleaseVideoModal`. Preview mode writes no read receipt, never dismisses
 * and streams uploaded videos from the admin preview read path.
 */
const ReleasePreviewOverlay: React.FC<Props> = ({
  isOpen,
  onBack,
  release,
  filesById
}) => {
  const getPreviewFile = useCallback(
    (updateId: string) => filesById[updateId],
    [filesById]
  );
  const {
    playVideo,
    closeVideo,
    activeVideo,
    activeVideoSrc,
    isVideoLoading,
    embed
  } = useReleaseVideoPlayer({ preview: true, getPreviewFile });

  const handleBack = () => {
    closeVideo();
    onBack();
  };

  return (
    <>
      <Modal
        isOpen={isOpen}
        onClose={handleBack}
        onBack={handleBack}
        backAriaLabel="Back to form"
        hideCloseButton
        width="xl"
        parentClassName="z-[110]"
        modalBodyRGClassName="max-h-[calc(100vh-10rem)] overflow-y-auto"
        title={`Preview: ${release.title || `Release ${release.version}`}`}
      >
        <div className="flex flex-col gap-6" data-testid="release-preview">
          <p
            role="status"
            className="rounded-lg border border-amber-300/60 bg-amber-50 px-3 py-2 text-sm font-medium text-amber-900 dark:border-amber-700/40 dark:bg-amber-950/40 dark:text-amber-200"
          >
            Preview — this is what users will see. Nothing is published, no
            read receipts are recorded and no notifications are sent.
          </p>

          {release.updates.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              Add at least one update to preview this release.
            </p>
          ) : (
            <>
              <section className="flex flex-col gap-2">
                <h4 className="text-sm font-semibold text-muted-foreground">
                  What&apos;s New popup
                </h4>
                <div className="mx-auto flex w-full max-w-180 flex-col gap-3 rounded-2xl border border-border bg-background p-4 sm:p-5">
                  <h3 className="text-base font-semibold text-foreground sm:text-lg">
                    What&apos;s New
                  </h3>
                  <p className="text-sm text-muted-foreground">
                    Here are the latest platform updates since your last visit.
                  </p>
                  <ReleasePopupSection release={release} onPlay={playVideo} />
                </div>
              </section>

              <section className="flex flex-col gap-2">
                <h4 className="text-sm font-semibold text-muted-foreground">
                  What&apos;s New page
                </h4>
                <div className="rounded-2xl border border-border bg-background p-3 sm:p-4">
                  <ReleasePageSection
                    release={release}
                    isUnseen
                    onPlay={playVideo}
                  />
                </div>
              </section>
            </>
          )}
        </div>
      </Modal>
      <ReleaseVideoModal
        activeVideo={isOpen ? activeVideo : null}
        activeVideoSrc={activeVideoSrc}
        isVideoLoading={isVideoLoading}
        embed={embed}
        onClose={closeVideo}
      />
    </>
  );
};

export default ReleasePreviewOverlay;
