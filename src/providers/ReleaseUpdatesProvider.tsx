import { useCallback, useEffect, useRef, useState } from 'react';

import {
  useDismissReleaseUpdates,
  useGetUnseenReleaseUpdates
} from '@api/release-updates';
import ReleasePopupSection from '@features/releaseUpdates/ReleasePopupSection';
import { EMPTY_RELEASES } from '@features/releaseUpdates/releaseUtils';
import ReleaseVideoModal from '@features/releaseUpdates/ReleaseVideoModal';
import { useReleaseVideoPlayer } from '@features/releaseUpdates/useReleaseVideoPlayer';
import Button from '@lib/Common/Button';
import Modal from '@lib/Common/Modal';
import { currentUser } from '@redux/ducks/user';
import { useAppSelector } from '@redux/hooks';

import type { ReleaseDTO } from '@api/types/release-update.dto';

/**
 * Global What’s New popup for platform release updates.
 * Surfaces only unseen releases on login and tracks viewed/watched state per user.
 * The full history lives on the standalone What's New page, so this popup never
 * has to double as an archive browser.
 *
 * Acknowledgement rule: only “Got it” calls dismiss and marks the release read.
 * Closing via X (or leaving the page) must not dismiss — the popup returns on
 * the next visit until the user clicks Got it.
 */
const ReleaseUpdatesProvider: React.FC<{ children: React.ReactNode }> = ({
  children
}) => {
  const authUser = useAppSelector(currentUser);
  const isAuthenticated = Boolean(authUser?.token && authUser?.id);

  const { data: unseenData, refetch: refetchUnseen } =
    useGetUnseenReleaseUpdates(isAuthenticated);
  const unseen = unseenData ?? EMPTY_RELEASES;

  const [isOpen, setIsOpen] = useState(false);
  const [sessionUnseen, setSessionUnseen] =
    useState<ReleaseDTO[]>(EMPTY_RELEASES);
  /**
   * Ids already shown this browser session. Soft-close (X) keeps them here so
   * the modal does not immediately re-open, but they are cleared on logout /
   * full reload so an unacknowledged release returns until Got it.
   */
  const shownReleaseIdsRef = useRef<Set<string>>(new Set());

  const { mutate: dismiss, isPending: isDismissing } =
    useDismissReleaseUpdates();

  const handleWatched = useCallback((updateId: string) => {
    setSessionUnseen((prev) =>
      prev.map((release) => ({
        ...release,
        updates: release.updates.map((update) =>
          update.id === updateId
            ? { ...update, viewed: true, watched: true }
            : update
        )
      }))
    );
  }, []);

  const {
    playVideo,
    closeVideo,
    resetVideo,
    activeVideo,
    activeVideoSrc,
    isVideoLoading,
    embed
  } = useReleaseVideoPlayer({
    onWatched: handleWatched
  });

  useEffect(() => {
    if (isAuthenticated) return;
    shownReleaseIdsRef.current = new Set();
    setIsOpen(false);
    setSessionUnseen(EMPTY_RELEASES);
    resetVideo();
  }, [isAuthenticated, resetVideo]);

  useEffect(() => {
    if (!isAuthenticated || isOpen) return;
    const fresh = unseen.filter(
      (release) => !shownReleaseIdsRef.current.has(release.id)
    );
    if (fresh.length === 0) return;
    fresh.forEach((release) => shownReleaseIdsRef.current.add(release.id));
    setSessionUnseen(unseen);
    setIsOpen(true);
  }, [isAuthenticated, isOpen, unseen]);

  /** X / non-ack close: hide for this session only — do not POST dismiss. */
  const handleCloseWithoutAck = () => {
    setIsOpen(false);
    setSessionUnseen(EMPTY_RELEASES);
    resetVideo();
  };

  /** Got it: only path that marks the release read server-side. */
  const handleGotIt = () => {
    const releaseIds = sessionUnseen.map((release) => release.id);
    dismiss(
      { releaseIds },
      {
        onSuccess: () => {
          setIsOpen(false);
          setSessionUnseen(EMPTY_RELEASES);
          resetVideo();
          void refetchUnseen();
        }
      }
    );
  };

  return (
    <>
      {children}
      {isAuthenticated && isOpen ? (
        <Modal
          isOpen={isOpen}
          onClose={handleCloseWithoutAck}
          width="md"
          parentClassName="z-[105]"
          className="!rounded-2xl"
          modalBodyRGClassName="!p-5 sm:!p-6"
          footerClassName="!px-5 sm:!px-6"
          footerInnerClassName="!py-4 gap-3 w-full !justify-stretch"
          title="What's New"
          footer={
            <div className="flex w-full justify-end">
              <Button
                variant="filled"
                title="Got it"
                onClick={handleGotIt}
                isLoading={isDismissing}
                isDisabled={isDismissing}
                className="w-full rounded-10px font-semibold! sm:w-auto sm:px-8!"
              />
            </div>
          }
        >
          <div className="flex flex-col gap-3">
            <p className="text-sm text-muted-foreground">
              Here are the latest platform updates since your last visit.
            </p>
            {sessionUnseen.length === 0 ? (
              <p className="text-sm text-muted-foreground">No updates found.</p>
            ) : (
              <div className="flex max-h-[min(60vh,32rem)] flex-col gap-4 overflow-y-auto pr-1">
                {sessionUnseen.map((release) => (
                  <ReleasePopupSection
                    key={release.id}
                    release={release}
                    onPlay={playVideo}
                  />
                ))}
              </div>
            )}
          </div>
        </Modal>
      ) : null}
      <ReleaseVideoModal
        activeVideo={activeVideo}
        activeVideoSrc={activeVideoSrc}
        isVideoLoading={isVideoLoading}
        embed={embed}
        onClose={closeVideo}
      />
    </>
  );
};

export default ReleaseUpdatesProvider;
