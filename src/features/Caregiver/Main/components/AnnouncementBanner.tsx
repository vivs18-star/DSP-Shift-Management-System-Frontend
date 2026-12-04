import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

import {
  useGetAnnouncementComments,
  useGetMyAnnouncements,
  useMarkAnnouncementOpened,
  useReactToAnnouncement,
  useRemoveAnnouncementReaction
} from '@api/announcements';
import {
  ANNOUNCEMENT_MEET_REACTION_EMOJIS,
  ANNOUNCEMENT_REACTION_EMOJI_DISPLAY,
  type AnnouncementMyDTO,
  type AnnouncementPriority,
  type AnnouncementReactionEmoji
} from '@api/types/announcement.dto';
import megaphoneAnnouncementIcon from '@assets/svg/MegaphoneAnnouncement.png';
import { useAnnouncementImageUrl } from '@features/admin/Announcements/hooks/useAnnouncementImageUrl';
import Icon from '@lib/Common/Icon';
import Modal from '@lib/Common/Modal';
import clsx from 'clsx';
import { useTranslation } from 'react-i18next';

import { formatDateTime12Hour } from '@/helper/dateUtils';

import { shouldAutoMarkAnnouncementOpened } from '../utils/announcementPassiveOpen';
import { readAnnouncementsQaOverride } from '../utils/announcementsQaOverride';

import AnnouncementsCardBoundary from './AnnouncementsCardBoundary';

/** Soft tinted pills from design mock (colored text, light fill). */
const DSP_PRIORITY_PILL_CLASS: Record<AnnouncementPriority, string> = {
  IMPORTANT:
    'bg-[#FDE8EC] text-[#C23B55] dark:bg-[#4A202B] dark:text-[#FDA4AF]',
  MEDIUM: 'bg-[#FFF1E0] text-[#C56A1A] dark:bg-[#49301A] dark:text-[#FDBA74]',
  NORMAL:
    'bg-peach-50 text-dsp-link dark:bg-dsp-hub-accent-surface dark:text-dsp-link'
};

const CARD_GAP_PX = 16;

/**
 * Longest the card may sit on skeleton tiles (#1039). The feed load itself is
 * bounded (timeout + one retry) but that can still add up to ~40s of grey
 * placeholders; past this point the card shows its titled section with a
 * "still loading" message and a Retry button instead, and swaps in the
 * content as soon as the feed resolves. Kept short (#1055): QA judges the
 * page once it stops changing, and 8s of grey tiles read as a card that
 * never loads.
 */
export const ANNOUNCEMENTS_SKELETON_MAX_MS = 3_000;

/**
 * How long the QA `slow` switch holds the card on its "taking longer than
 * usual" state before letting the real feed through (#1055). A slow load is
 * still a load: it must end in the announcements (or the empty / error
 * state), never rest on the slow message. Retry lets the feed through at once.
 */
export const ANNOUNCEMENTS_QA_SLOW_RELEASE_MS = 6_000;

/**
 * Stable hook for QA and tests: the card root always carries this test id and
 * a `data-state` of `loading`, `slow`, `error`, `empty` or `content`, so the
 * settled state can be checked without relying on translated copy (#1039).
 */
export const ANNOUNCEMENTS_CARD_TEST_ID = 'dsp-announcements-card';

/**
 * When the current, still unsettled first load of the feed was first seen
 * (epoch ms), or `null` once it settled. Kept outside the component so the
 * skeleton budget is not restarted when the dashboard remounts (route guard
 * redirect, "Go To Dashboard" from the 404 page, a Suspense fallback): before
 * this, every remount gave the card a fresh budget, so a slow feed could keep
 * the grey tiles on screen far past ANNOUNCEMENTS_SKELETON_MAX_MS (#1055).
 */
let feedPendingSince: number | null = null;

/**
 * A remembered start older than this cannot belong to the load still in
 * flight (one bounded load plus its retry ends well before), so it was left
 * behind by a load that settled while no card was mounted: start afresh.
 */
const FEED_PENDING_STALE_MS = 60_000;

/**
 * How long the QA-forced never-settling load (`?qaAnnouncementsState=loading`
 * and its aliases) shows its skeleton tiles before the slow state (#1070).
 * Shorter than ANNOUNCEMENTS_SKELETON_MAX_MS: the skeletons do not change the
 * page, so QA's check judged the page settled (and took its screenshot) while
 * the 3 s budget was still running, and the card read as stuck on grey tiles.
 */
export const ANNOUNCEMENTS_QA_LOADING_SKELETON_MS = 1_500;

/** How often a pending skeleton budget is re-checked against the clock. */
const BUDGET_POLL_MS = 250;

/**
 * When the forced QA load was first shown (epoch ms). Module-level like
 * feedPendingSince, so a remount of the dashboard does not restart it.
 */
let forcedLoadingSince: number | null = null;

/** Test helper: forget the shared skeleton clocks. */
export function resetAnnouncementsSkeletonClockForTests(): void {
  feedPendingSince = null;
  forcedLoadingSince = null;
}

const forcedLoadingSpent = (ms: number): boolean =>
  forcedLoadingSince !== null && Date.now() - forcedLoadingSince >= ms;

/**
 * True once the QA-forced load has shown its skeletons for `ms`. Its own
 * clock, independent of the real feed, so the forced state cannot be held on
 * skeletons by anything the real request does. Polled on an interval as well
 * as on a timeout, so one lost or clamped timer cannot leave it stuck.
 */
function useForcedLoadingExpired(enabled: boolean, ms: number): boolean {
  const [expired, setExpired] = useState(
    () =>
      enabled &&
      forcedLoadingSince !== null &&
      Date.now() - forcedLoadingSince <= FEED_PENDING_STALE_MS &&
      forcedLoadingSpent(ms)
  );
  useEffect(() => {
    if (!enabled) return;
    if (
      forcedLoadingSince === null ||
      Date.now() - forcedLoadingSince > FEED_PENDING_STALE_MS
    ) {
      forcedLoadingSince = Date.now();
    }
    let poll: ReturnType<typeof setInterval> | undefined;
    const check = () => {
      if (!forcedLoadingSpent(ms)) return;
      setExpired(true);
      if (poll !== undefined) clearInterval(poll);
    };
    const remaining = Math.max(
      0,
      ms - (Date.now() - (forcedLoadingSince ?? Date.now()))
    );
    const timer = setTimeout(check, remaining);
    poll = setInterval(check, BUDGET_POLL_MS);
    check();
    return () => {
      clearTimeout(timer);
      clearInterval(poll);
    };
  }, [enabled, ms]);
  return enabled && (expired || forcedLoadingSpent(ms));
}

const dropStalePendingStart = (): void => {
  if (
    feedPendingSince !== null &&
    Date.now() - feedPendingSince > FEED_PENDING_STALE_MS
  ) {
    feedPendingSince = null;
  }
};

const elapsedPendingMs = (): number =>
  feedPendingSince === null ? 0 : Math.max(0, Date.now() - feedPendingSince);

/** Whether the shared skeleton budget has already run out. */
const pendingBudgetSpent = (ms: number): boolean =>
  feedPendingSince !== null && elapsedPendingMs() >= ms;

/**
 * True once `active` has stayed true for `ms`, counted from when the pending
 * load was first seen by any mount of the card. The clock only restarts once
 * the feed has actually settled (data or error): a load that flaps between
 * pending and idle (paused while offline or unfocused, refetch on focus
 * before the first answer) keeps its spent budget, so it cannot keep the
 * card on skeleton tiles by restarting the clock over and over (#1070).
 */
function useStuckLoading(
  active: boolean,
  settled: boolean,
  ms: number
): boolean {
  const [stuck, setStuck] = useState(() => {
    if (!active) return false;
    dropStalePendingStart();
    return pendingBudgetSpent(ms);
  });
  useEffect(() => {
    if (!active) {
      if (settled) feedPendingSince = null;
      return;
    }
    dropStalePendingStart();
    if (feedPendingSince === null) feedPendingSince = Date.now();
    const remaining = Math.max(0, ms - elapsedPendingMs());
    const timer = setTimeout(() => setStuck(true), remaining);
    // Safety net: re-check the shared clock, so a lost or clamped timer
    // (throttled tab, timer cleared by a quick flap) cannot leave the card on
    // skeleton tiles past the budget (#1070).
    const poll = setInterval(() => {
      if (!pendingBudgetSpent(ms)) return;
      setStuck(true);
      clearInterval(poll);
    }, BUDGET_POLL_MS);
    return () => {
      clearTimeout(timer);
      clearInterval(poll);
      setStuck(false);
    };
  }, [active, settled, ms]);
  return active && (stuck || pendingBudgetSpent(ms));
}

const SECTION_BORDER = 'border border-border';

/** How many full cards fit in the carousel viewport. */
function visibleCardCount(containerWidth: number): number {
  if (containerWidth < 640) return 1;
  if (containerWidth < 1024) return 2;
  return 3;
}

function AnnouncementSectionIcon() {
  return (
    <img
      src={megaphoneAnnouncementIcon}
      alt=""
      aria-hidden
      className="size-10 shrink-0 rounded-[10px] bg-dsp-hub-accent-surface object-cover"
    />
  );
}

/** Line-art smiley used as the reaction trigger (matches product mock). */
function SmileyIcon({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden
      className={className}
      xmlns="http://www.w3.org/2000/svg"
    >
      <circle cx="12" cy="12" r="9" stroke="currentColor" strokeWidth="1.75" />
      <circle cx="9" cy="10" r="1.15" fill="currentColor" />
      <circle cx="15" cy="10" r="1.15" fill="currentColor" />
      <path
        d="M8.5 14.25c1.1 1.35 2.35 2 3.5 2s2.4-.65 3.5-2"
        stroke="currentColor"
        strokeWidth="1.75"
        strokeLinecap="round"
      />
    </svg>
  );
}

function AnnouncementCommentsModal({
  announcementId,
  title,
  isOpen,
  onClose
}: {
  announcementId: string;
  title: string;
  isOpen: boolean;
  onClose: () => void;
}) {
  const { t } = useTranslation('dsp');
  const {
    data: comments,
    isLoading,
    isError,
    refetch
  } = useGetAnnouncementComments(announcementId, isOpen);

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={t('main.announcementsCommentsTitle')}
      width="sm"
      className="rounded-20px"
    >
      <div className="flex flex-col gap-3">
        <p className="text-sm font-medium text-foreground line-clamp-2">
          {title}
        </p>
        <div className="scrollbar-dsp flex max-h-72 flex-col gap-3 overflow-y-auto pr-1">
          {isLoading ? (
            <p className="py-6 text-center text-sm text-muted-foreground">
              {t('main.announcementsCommentsLoading')}
            </p>
          ) : isError ? (
            <div className="flex flex-col items-center gap-2 py-6">
              <p className="text-center text-sm text-muted-foreground">
                {t('main.announcementsCommentsError')}
              </p>
              <button
                type="button"
                onClick={() => void refetch()}
                className="text-sm font-semibold text-dsp-hub-link hover:underline"
              >
                {t('main.announcementsCommentsRetry', {
                  defaultValue: 'Retry'
                })}
              </button>
            </div>
          ) : comments?.length ? (
            comments.map((c) => (
              <div
                key={c.id}
                className="rounded-lg border border-border bg-muted/30 p-3"
              >
                <p className="text-xs text-muted-foreground">
                  {formatDateTime12Hour(c.createdAt)}
                </p>
                <p className="mt-1 whitespace-pre-wrap text-sm text-foreground">
                  {c.body}
                </p>
              </div>
            ))
          ) : (
            <p className="py-6 text-center text-sm text-muted-foreground">
              {t('main.announcementsCommentsEmpty')}
            </p>
          )}
        </div>
      </div>
    </Modal>
  );
}

function AnnouncementCard({
  announcement,
  onView,
  widthPx,
  fullWidth = false
}: {
  announcement: AnnouncementMyDTO;
  onView: (id: string) => void;
  /** Exact pixel width for carousel slides (prevents partial cut-off). */
  widthPx?: number;
  fullWidth?: boolean;
}) {
  const { t } = useTranslation('dsp');
  const { t: tAnnouncements } = useTranslation('announcements');
  const cardRef = useRef<HTMLElement | null>(null);
  const pickerRef = useRef<HTMLDivElement | null>(null);
  const smileyBtnRef = useRef<HTMLButtonElement | null>(null);
  const hasNotifiedView = useRef(false);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [commentsOpen, setCommentsOpen] = useState(false);
  const { url: imageUrl } = useAnnouncementImageUrl(
    announcement.imageUrl,
    Boolean(announcement.imageFileId)
  );
  const { mutate: react } = useReactToAnnouncement();
  const { mutate: removeReaction } = useRemoveAnnouncementReaction();

  useEffect(() => {
    if (!shouldAutoMarkAnnouncementOpened(announcement)) return;
    if (hasNotifiedView.current) return;
    const node = cardRef.current;
    if (!node || typeof IntersectionObserver === 'undefined') {
      hasNotifiedView.current = true;
      onView(announcement.id);
      return;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        if (!entries.some((entry) => entry.isIntersecting)) return;
        if (hasNotifiedView.current) return;
        hasNotifiedView.current = true;
        onView(announcement.id);
        observer.disconnect();
      },
      { threshold: 0.55 }
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, [announcement, onView]);

  useEffect(() => {
    if (!pickerOpen) return;
    const onPointerDown = (event: MouseEvent) => {
      const target = event.target as Node;
      if (pickerRef.current?.contains(target)) return;
      if (smileyBtnRef.current?.contains(target)) return;
      setPickerOpen(false);
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setPickerOpen(false);
    };
    document.addEventListener('mousedown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [pickerOpen]);

  const activeReactions = useMemo(() => {
    const breakdown = Array.isArray(announcement.reactionBreakdown)
      ? announcement.reactionBreakdown
      : [];
    return breakdown
      .filter((row) => row != null && row.count > 0)
      .sort((a, b) => {
        if (a.emoji === announcement.myReaction) return -1;
        if (b.emoji === announcement.myReaction) return 1;
        return b.count - a.count;
      });
  }, [announcement.myReaction, announcement.reactionBreakdown]);

  const handleReact = (emoji: AnnouncementReactionEmoji) => {
    if (announcement.myReaction === emoji) {
      removeReaction(announcement.id);
    } else {
      react({ id: announcement.id, emoji });
    }
    setPickerOpen(false);
  };

  const commentCount = announcement.commentCount ?? 0;
  const compactImage =
    !fullWidth && typeof widthPx === 'number' && widthPx < 340;

  return (
    <>
      <article
        ref={cardRef}
        style={
          fullWidth || widthPx == null
            ? undefined
            : { width: widthPx, minWidth: widthPx, maxWidth: widthPx }
        }
        className={clsx(
          'box-border flex gap-3 rounded-[14px] border border-border bg-background/45 p-4 dark:bg-background',
          'snap-start snap-always',
          fullWidth ? 'w-full min-h-[156px]' : 'h-[156px] shrink-0'
        )}
      >
        <div className="relative flex min-w-0 flex-1 flex-col">
          <span
            className={clsx(
              'inline-flex w-fit max-w-full items-center truncate rounded-[6px] px-2 py-[3px]',
              'text-[10px] font-bold leading-none tracking-[0.02em]',
              announcement.priority === 'IMPORTANT' && 'uppercase',
              DSP_PRIORITY_PILL_CLASS[announcement.priority]
            )}
          >
            {tAnnouncements(`priority.${announcement.priority}`)}
          </span>

          <h3 className="mt-2.5 line-clamp-2 text-[15px] font-bold leading-[1.25] text-foreground">
            {announcement.title}
          </h3>
          <p className="mt-1 line-clamp-2 text-[12.5px] leading-[1.35] text-muted-foreground">
            {announcement.body}
          </p>

          <div className="mt-auto flex min-w-0 items-center gap-1.5 pt-2.5">
            {activeReactions.length > 0 ? (
              <div className="flex min-w-0 items-center gap-1.5 overflow-x-auto [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
                {activeReactions.map((row) => {
                  const isMine = announcement.myReaction === row.emoji;
                  // Solo own reaction → "You"; otherwise show aggregate count (highlighted if mine).
                  const label =
                    isMine && row.count === 1
                      ? t('main.announcementsYourReaction')
                      : String(row.count);
                  return (
                    <button
                      key={row.emoji}
                      type="button"
                      onClick={() => handleReact(row.emoji)}
                      aria-label={
                        isMine
                          ? t('main.announcementsRemoveReaction')
                          : t('main.announcementsReactWith', {
                              emoji:
                                ANNOUNCEMENT_REACTION_EMOJI_DISPLAY[row.emoji]
                            })
                      }
                      aria-pressed={isMine}
                      className={clsx(
                        'inline-flex h-7 shrink-0 items-center gap-1 rounded-full border px-2',
                        'text-[12px] font-semibold leading-none transition-colors',
                        isMine
                          ? 'border-dsp-hub-link/40 bg-dsp-hub-accent-surface text-foreground'
                          : 'border-border bg-card text-foreground hover:bg-muted'
                      )}
                    >
                      <span className="text-[14px] leading-none">
                        {ANNOUNCEMENT_REACTION_EMOJI_DISPLAY[row.emoji]}
                      </span>
                      <span className="tabular-nums">{label}</span>
                    </button>
                  );
                })}
              </div>
            ) : null}

            <div className="relative shrink-0">
              <button
                ref={smileyBtnRef}
                type="button"
                aria-label={t('main.announcementsReact')}
                aria-expanded={pickerOpen}
                aria-haspopup="menu"
                onClick={() => setPickerOpen((open) => !open)}
                className={clsx(
                  'inline-flex size-7 items-center justify-center rounded-full',
                  'text-muted-foreground transition-colors hover:bg-muted hover:text-foreground',
                  pickerOpen && 'bg-muted text-foreground'
                )}
              >
                <SmileyIcon className="size-[18px]" />
              </button>

              {pickerOpen ? (
                <div
                  ref={pickerRef}
                  role="menu"
                  className={clsx(
                    'absolute bottom-[calc(100%+8px)] left-0 z-30',
                    'flex items-center gap-0.5 rounded-full border border-border',
                    'bg-card px-1.5 py-1 shadow-dropdown'
                  )}
                >
                  {ANNOUNCEMENT_MEET_REACTION_EMOJIS.map((emoji) => {
                    const isActive = announcement.myReaction === emoji;
                    return (
                      <button
                        key={emoji}
                        type="button"
                        role="menuitem"
                        aria-label={t('main.announcementsReactWith', {
                          emoji: ANNOUNCEMENT_REACTION_EMOJI_DISPLAY[emoji]
                        })}
                        onClick={() => handleReact(emoji)}
                        className={clsx(
                          'flex size-8 items-center justify-center rounded-full text-[18px]',
                          'transition-transform hover:scale-125 hover:bg-muted',
                          isActive && 'bg-dsp-hub-accent-surface'
                        )}
                      >
                        {ANNOUNCEMENT_REACTION_EMOJI_DISPLAY[emoji]}
                      </button>
                    );
                  })}
                </div>
              ) : null}
            </div>

            <button
              type="button"
              aria-label={t('main.announcementsComments')}
              onClick={() => setCommentsOpen(true)}
              className={clsx(
                'inline-flex h-7 shrink-0 items-center gap-1 rounded-full px-1.5',
                'text-muted-foreground transition-colors hover:bg-muted hover:text-foreground'
              )}
            >
              <Icon name="message" className="icon-wrapper size-4" />
              {commentCount > 0 ? (
                <span className="text-[12px] font-semibold tabular-nums text-foreground">
                  {t('main.announcementsCommentCount', {
                    count: commentCount
                  })}
                </span>
              ) : null}
            </button>
          </div>
        </div>

        <div
          className={clsx(
            // Fixed square — do not use <img> here: global `img { height: auto }`
            // leaves landscape uploads short and shows this muted band underneath.
            'shrink-0 self-start overflow-hidden rounded-[10px] border border-border bg-muted bg-center bg-no-repeat',
            imageUrl ? 'bg-cover' : null,
            compactImage ? 'h-[96px] w-[96px]' : 'h-[116px] w-[116px]'
          )}
          style={imageUrl ? { backgroundImage: `url(${imageUrl})` } : undefined}
          role={imageUrl ? 'img' : undefined}
          aria-hidden={imageUrl ? true : undefined}
        />
      </article>

      <AnnouncementCommentsModal
        announcementId={announcement.id}
        title={announcement.title}
        isOpen={commentsOpen}
        onClose={() => setCommentsOpen(false)}
      />
    </>
  );
}

type AnnouncementBannerProps = {
  className?: string;
  /** When true, omit the outer white card so parent can wrap hub sections. */
  embedded?: boolean;
};

const announcementsShellClass = (
  embedded: boolean,
  className?: string
): string =>
  embedded
    ? clsx(
        'w-full min-w-0 max-w-full rounded-[14px] border border-dsp-hub-panel-border bg-dsp-hub-panel p-4 text-card-foreground sm:p-5',
        className
      )
    : clsx(
        'w-full min-w-0 max-w-full rounded-[16px] bg-card p-4 text-card-foreground sm:p-5',
        SECTION_BORDER,
        className
      );

/**
 * DSP My Shift Hub announcements — matches design mock below the hero.
 * Wrapped in its own error boundary so a failure inside the card shows the
 * card's error state instead of blanking the whole of `/dsp/main` (#1070).
 */
export default function AnnouncementBanner({
  className,
  embedded = false
}: AnnouncementBannerProps) {
  return (
    <AnnouncementsCardBoundary
      fallbackClassName={announcementsShellClass(embedded, className)}
    >
      <AnnouncementBannerContent className={className} embedded={embedded} />
    </AnnouncementsCardBoundary>
  );
}

function AnnouncementBannerContent({
  className,
  embedded = false
}: AnnouncementBannerProps) {
  const { t } = useTranslation('dsp');
  const query = useGetMyAnnouncements();
  // QA-only override (`?qaAnnouncementsState=empty|error|slow|loading`,
  // aliases `?qaAnnouncements=` and `?announcements=`, or the
  // `qaAnnouncementsState` localStorage key; never in production) so the
  // fallback states can be checked on populated accounts.
  const [qaOverrideRaw] = useState(readAnnouncementsQaOverride);
  // The forced slow state is a slow load, not a dead end: it lets the real
  // feed through after ANNOUNCEMENTS_QA_SLOW_RELEASE_MS or on Retry, so the
  // card always settles on content, empty or error (#1055).
  const [qaSlowReleased, setQaSlowReleased] = useState(false);
  useEffect(() => {
    if (qaOverrideRaw !== 'slow' || qaSlowReleased) return;
    const timer = setTimeout(
      () => setQaSlowReleased(true),
      ANNOUNCEMENTS_QA_SLOW_RELEASE_MS
    );
    return () => clearTimeout(timer);
  }, [qaOverrideRaw, qaSlowReleased]);
  const qaOverride =
    qaOverrideRaw === 'slow' && qaSlowReleased ? null : qaOverrideRaw;
  const forcesPending = qaOverride === 'slow' || qaOverride === 'loading';
  const { isFetching, refetch } = query;
  const retrySlowLoad = useCallback(() => {
    if (qaOverride === 'slow') setQaSlowReleased(true);
    // The first load may still be in flight: let it finish instead of
    // cancelling it and starting the wait over (#1055).
    void refetch({ cancelRefetch: false });
  }, [qaOverride, refetch]);
  const data = forcesPending ? undefined : qaOverride ? [] : query.data;
  const isLoading = forcesPending ? true : qaOverride ? false : query.isLoading;
  const isError =
    qaOverride === 'error' ? true : qaOverride ? false : query.isError;
  const { mutate: markOpened } = useMarkAnnouncementOpened();
  const scrollerRef = useRef<HTMLDivElement>(null);
  const [showAll, setShowAll] = useState(false);
  const [cardWidthPx, setCardWidthPx] = useState(0);
  const [pageSize, setPageSize] = useState(1);
  const isFirstLoadPending = Boolean(isLoading && !isError && !data);
  // The feed has answered (with a list, `null`, or an error): only then may
  // the next first-load start a fresh skeleton budget.
  const hasSettled = isError || data !== undefined;
  const isStuckLoading = useStuckLoading(
    isFirstLoadPending,
    hasSettled,
    ANNOUNCEMENTS_SKELETON_MAX_MS
  );
  // The forced never-settling load leaves its skeletons on its own, shorter
  // clock, so the forced `loading` state always ends in `slow` (#1070).
  const forcedLoadingExpired = useForcedLoadingExpired(
    qaOverride === 'loading',
    ANNOUNCEMENTS_QA_LOADING_SKELETON_MS
  );
  const isLoadingTooLong =
    qaOverride === 'slow' || forcedLoadingExpired || isStuckLoading;

  // A settled feed with `null` / non-list data counts as empty, never as
  // "still loading" (#1025). Entries that are not announcement objects are
  // dropped so one malformed row cannot crash the card (#1070).
  const slides = useMemo<AnnouncementMyDTO[]>(
    () =>
      Array.isArray(data)
        ? data.filter(
            (item): item is AnnouncementMyDTO =>
              item != null && typeof item === 'object'
          )
        : [],
    [data]
  );

  const measureCarousel = useCallback(() => {
    const el = scrollerRef.current;
    if (!el) return;
    const width = el.clientWidth;
    if (width <= 0) return;
    const count = visibleCardCount(width);
    const nextWidth = Math.floor((width - CARD_GAP_PX * (count - 1)) / count);
    setPageSize(count);
    setCardWidthPx(Math.max(240, nextWidth));

    // Keep scroll position on a full-card boundary after resize.
    const step = nextWidth + CARD_GAP_PX;
    if (step > 0) {
      const index = Math.round(el.scrollLeft / step);
      el.scrollLeft = index * step;
    }
  }, []);

  useEffect(() => {
    if (showAll) return;
    const el = scrollerRef.current;
    if (!el) return;

    measureCarousel();
    const observer = new ResizeObserver(() => measureCarousel());
    observer.observe(el);
    return () => observer.disconnect();
  }, [showAll, slides.length, measureCarousel]);

  const scrollByOne = useCallback(
    (direction: -1 | 1) => {
      const el = scrollerRef.current;
      if (!el || cardWidthPx <= 0) return;
      const step = cardWidthPx + CARD_GAP_PX;
      const maxIndex = Math.max(0, slides.length - pageSize);
      const currentIndex = Math.round(el.scrollLeft / step);
      const nextIndex = Math.min(
        maxIndex,
        Math.max(0, currentIndex + direction)
      );
      el.scrollTo({ left: nextIndex * step, behavior: 'smooth' });
    },
    [cardWidthPx, pageSize, slides.length]
  );

  /** View All / arrows only when cards exceed the visible carousel slots. */
  const needsCarouselControls = slides.length > pageSize;

  useEffect(() => {
    if (showAll && !needsCarouselControls) {
      setShowAll(false);
    }
  }, [showAll, needsCarouselControls]);

  const shellClass = announcementsShellClass(embedded, className);

  // Skeletons only while the first load is genuinely in flight, and never for
  // longer than ANNOUNCEMENTS_SKELETON_MAX_MS (#1039). The real section header
  // is shown straight away so the card never reads as blank grey tiles: only
  // the three announcement cards are placeholders (#1070).
  if (isLoading && !isError && slides.length === 0 && !isLoadingTooLong) {
    return (
      <section
        className={shellClass}
        data-testid={ANNOUNCEMENTS_CARD_TEST_ID}
        data-state="loading"
        aria-busy="true"
      >
        <div className="mb-4 flex min-w-0 items-center gap-2.5">
          <AnnouncementSectionIcon />
          <div className="min-w-0">
            <h2 className="text-[18px] font-bold leading-tight text-foreground">
              {t('main.announcementsTitle')}
            </h2>
            <p className="mt-0.5 text-[13px] leading-snug text-muted-foreground">
              {t('main.announcementsSubtitle', {
                defaultValue: 'Latest updates and important notices.'
              })}
            </p>
          </div>
        </div>
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          {[0, 1, 2].map((key) => (
            <div
              key={key}
              className="h-[156px] w-full animate-pulse rounded-[14px] bg-muted"
            />
          ))}
        </div>
      </section>
    );
  }

  if (isLoadingTooLong && slides.length === 0) {
    // Slow feed: a titled, settled section with retry instead of grey tiles.
    return (
      <section
        className={shellClass}
        data-testid={ANNOUNCEMENTS_CARD_TEST_ID}
        data-state="slow"
      >
        <div className="mb-1 flex items-center gap-2.5">
          <AnnouncementSectionIcon />
          <h2 className="text-[18px] font-bold text-foreground">
            {t('main.announcementsTitle')}
          </h2>
        </div>
        <div className="flex flex-wrap items-center gap-3 pl-[50px]">
          <p role="status" className="text-[13px] text-muted-foreground">
            {t('main.announcementsSlow', {
              defaultValue: 'Announcements are taking longer than usual.'
            })}
          </p>
          <button
            type="button"
            onClick={retrySlowLoad}
            className="cursor-pointer text-[13px] font-semibold text-dsp-hub-link hover:underline"
          >
            {t('main.announcementsCommentsRetry', { defaultValue: 'Retry' })}
          </button>
        </div>
      </section>
    );
  }

  if (isError && slides.length === 0) {
    // Failed feed: show a settled state with retry instead of skeletons.
    return (
      <section
        className={shellClass}
        data-testid={ANNOUNCEMENTS_CARD_TEST_ID}
        data-state="error"
      >
        <div className="mb-1 flex items-center gap-2.5">
          <AnnouncementSectionIcon />
          <h2 className="text-[18px] font-bold text-foreground">
            {t('main.announcementsTitle')}
          </h2>
        </div>
        <div className="flex flex-wrap items-center gap-3 pl-[50px]">
          <p role="alert" className="text-[13px] text-muted-foreground">
            {t('main.announcementsError', {
              defaultValue: 'Could not load announcements.'
            })}
          </p>
          <button
            type="button"
            disabled={isFetching}
            onClick={() => void refetch()}
            className="cursor-pointer text-[13px] font-semibold text-dsp-hub-link hover:underline disabled:cursor-default disabled:opacity-60"
          >
            {t('main.announcementsCommentsRetry', { defaultValue: 'Retry' })}
          </button>
        </div>
      </section>
    );
  }

  if (slides.length === 0) {
    return (
      <section
        className={shellClass}
        data-testid={ANNOUNCEMENTS_CARD_TEST_ID}
        data-state="empty"
      >
        <div className="mb-1 flex items-center gap-2.5">
          <AnnouncementSectionIcon />
          <h2 className="text-[18px] font-bold text-foreground">
            {t('main.announcementsTitle')}
          </h2>
        </div>
        <p
          role="status"
          className="pl-[50px] text-[13px] text-muted-foreground"
        >
          {t('main.announcementsEmpty', {
            defaultValue: 'No announcements right now. Check back later.'
          })}
        </p>
      </section>
    );
  }

  return (
    <section
      className={shellClass}
      data-testid={ANNOUNCEMENTS_CARD_TEST_ID}
      data-state="content"
    >
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-2.5">
          <AnnouncementSectionIcon />
          <div className="min-w-0">
            <h2 className="text-[18px] font-bold leading-tight text-foreground">
              {t('main.announcementsTitle')}
            </h2>
            <p className="mt-0.5 text-[13px] leading-snug text-muted-foreground">
              {t('main.announcementsSubtitle', {
                defaultValue: 'Latest updates and important notices.'
              })}
            </p>
          </div>
        </div>

        {needsCarouselControls || showAll ? (
          <div className="flex shrink-0 items-center gap-2.5">
            <button
              type="button"
              onClick={() => setShowAll((prev) => !prev)}
              className="cursor-pointer text-[13px] font-semibold text-dsp-hub-link hover:underline"
            >
              {showAll
                ? t('main.announcementsShowLess', { defaultValue: 'Show Less' })
                : t('main.announcementsViewAll', { defaultValue: 'View All' })}
            </button>
            {!showAll ? (
              <>
                <button
                  type="button"
                  aria-label={t('main.announcementsPrev', {
                    defaultValue: 'Previous'
                  })}
                  onClick={() => scrollByOne(-1)}
                  className="flex size-9 cursor-pointer items-center justify-center rounded-full border border-border bg-card text-foreground hover:bg-muted"
                >
                  <Icon name="previousarrow" className="icon-wrapper h-4 w-4" />
                </button>
                <button
                  type="button"
                  aria-label={t('main.announcementsNext', {
                    defaultValue: 'Next'
                  })}
                  onClick={() => scrollByOne(1)}
                  className="flex size-9 cursor-pointer items-center justify-center rounded-full border border-border bg-card text-foreground hover:bg-muted"
                >
                  <Icon name="nextarrow" className="icon-wrapper h-4 w-4" />
                </button>
              </>
            ) : null}
          </div>
        ) : null}
      </div>

      {showAll ? (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {slides.map((announcement) => (
            <AnnouncementCard
              key={announcement.id}
              announcement={announcement}
              onView={markOpened}
              fullWidth
            />
          ))}
        </div>
      ) : (
        <div
          ref={scrollerRef}
          className={clsx(
            'flex w-full min-w-0 max-w-full overflow-x-auto overscroll-x-contain',
            'snap-x snap-mandatory scroll-smooth',
            '[-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden'
          )}
          style={{ gap: CARD_GAP_PX }}
        >
          {slides.map((announcement) => (
            <AnnouncementCard
              key={announcement.id}
              announcement={announcement}
              onView={markOpened}
              widthPx={cardWidthPx || undefined}
            />
          ))}
        </div>
      )}
    </section>
  );
}
