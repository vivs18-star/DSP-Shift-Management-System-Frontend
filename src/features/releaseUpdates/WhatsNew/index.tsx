import { useCallback, useMemo, useRef, useState } from 'react';

import { useGetReleaseUpdates } from '@api/release-updates';
import ReleasePageSection from '@features/releaseUpdates/ReleasePageSection';
import {
  EMPTY_RELEASES,
  RELEASE_CATEGORIES
} from '@features/releaseUpdates/releaseUtils';
import ReleaseVideoModal from '@features/releaseUpdates/ReleaseVideoModal';
import { useReleaseVideoPlayer } from '@features/releaseUpdates/useReleaseVideoPlayer';
import Icon from '@lib/Common/Icon';
import InputField from '@lib/Common/Input';
import clsx from 'clsx';

import type { ReleaseDTO } from '@api/types/release-update.dto';

const matchesSearch = (haystack: string, needle: string) =>
  haystack.toLowerCase().includes(needle);

/**
 * Standalone release history. Reachable any time from the header, so it must not
 * depend on having unseen updates the way the login popup does.
 */
export default function WhatsNew() {
  const { data, isLoading } = useGetReleaseUpdates(true);
  const releases = data ?? EMPTY_RELEASES;

  const [search, setSearch] = useState('');
  const [category, setCategory] = useState<string>('');
  /** Local watched overlay so a played video greys out its "New" pill immediately. */
  const [watchedIds, setWatchedIds] = useState<Set<string>>(new Set());
  const releaseRefs = useRef<Record<string, HTMLElement | null>>({});

  const handleWatched = useCallback((updateId: string) => {
    setWatchedIds((prev) => new Set(prev).add(updateId));
  }, []);

  const {
    playVideo,
    closeVideo,
    activeVideo,
    activeVideoSrc,
    isVideoLoading,
    embed
  } = useReleaseVideoPlayer({
    onWatched: handleWatched
  });

  const filtered = useMemo<ReleaseDTO[]>(() => {
    const term = search.trim().toLowerCase();
    if (!term && !category) return releases;

    return releases
      .map((release) => ({
        ...release,
        updates: release.updates.filter((update) => {
          if (category && update.category !== category) return false;
          if (!term) return true;
          return (
            matchesSearch(update.title, term) ||
            matchesSearch(update.summary, term) ||
            matchesSearch(update.module ?? '', term) ||
            matchesSearch(release.version, term) ||
            matchesSearch(release.title ?? '', term)
          );
        })
      }))
      .filter((release) => release.updates.length > 0);
  }, [releases, search, category]);

  const totalUpdates = useMemo(
    () => releases.reduce((sum, release) => sum + release.updates.length, 0),
    [releases]
  );

  const isUnseen = useCallback(
    (release: ReleaseDTO) =>
      release.updates.some(
        (update) => !update.viewed && !watchedIds.has(update.id)
      ),
    [watchedIds]
  );

  const scrollToRelease = (releaseId: string) => {
    releaseRefs.current[releaseId]?.scrollIntoView({
      behavior: 'smooth',
      block: 'start'
    });
  };

  const hasFilters = Boolean(search.trim() || category);

  // The app layout owns the scroll container; a nested one would break the sticky nav.
  return (
    <div className="mx-auto w-full max-w-[1600px]">
      <div className="py-2">
        <header className="mb-6">
          <h1 className="text-2xl font-semibold text-foreground sm:text-3xl">
            What&apos;s New
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Every platform release available to you, newest first
            {totalUpdates > 0
              ? ` · ${releases.length} ${
                  releases.length === 1 ? 'release' : 'releases'
                }, ${totalUpdates} ${totalUpdates === 1 ? 'update' : 'updates'}`
              : ''}
            .
          </p>
        </header>

        <div className="mb-6 flex flex-col gap-3">
          <InputField
            type="search"
            placeholder="Search updates, modules, or versions"
            icon="search"
            iconFirst
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            parentClassName="w-full sm:max-w-md"
          />
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setCategory('')}
              className={clsx(
                'rounded-full border px-3 py-1 text-xs font-semibold transition',
                category === ''
                  ? 'border-primary bg-primary/10 text-primary'
                  : 'border-border bg-card text-muted-foreground hover:bg-muted'
              )}
            >
              All
            </button>
            {RELEASE_CATEGORIES.map((option) => (
              <button
                key={option}
                type="button"
                onClick={() =>
                  setCategory((current) => (current === option ? '' : option))
                }
                className={clsx(
                  'rounded-full border px-3 py-1 text-xs font-semibold transition',
                  category === option
                    ? 'border-primary bg-primary/10 text-primary'
                    : 'border-border bg-card text-muted-foreground hover:bg-muted'
                )}
              >
                {option}
              </button>
            ))}
          </div>
        </div>

        {isLoading ? (
          <div className="flex flex-col gap-4">
            {[0, 1, 2].map((key) => (
              <div
                key={key}
                className="h-40 animate-pulse rounded-2xl border border-border bg-card"
              />
            ))}
          </div>
        ) : releases.length === 0 ? (
          <EmptyState
            title="No releases yet"
            description="Platform updates will appear here as soon as they are saved."
          />
        ) : filtered.length === 0 ? (
          <EmptyState
            title="No matching updates"
            description="Try a different search term or clear the category filter."
          />
        ) : (
          <div className="flex gap-8">
            {!hasFilters && releases.length > 1 ? (
              <nav
                aria-label="Releases"
                className="sticky top-4 hidden h-fit w-52 shrink-0 lg:block"
              >
                <p className="mb-2 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
                  Versions
                </p>
                <ul className="flex flex-col gap-1">
                  {releases.map((release) => (
                    <li key={release.id}>
                      <button
                        type="button"
                        onClick={() => scrollToRelease(release.id)}
                        className="flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-left text-sm text-muted-foreground transition hover:bg-muted hover:text-foreground"
                      >
                        <span className="truncate font-medium">
                          v{release.version}
                        </span>
                        {isUnseen(release) ? (
                          <span className="size-1.5 shrink-0 rounded-full bg-primary" />
                        ) : null}
                      </button>
                    </li>
                  ))}
                </ul>
              </nav>
            ) : null}

            <div className="min-w-0 flex-1">
              <ol className="relative flex flex-col gap-6 sm:border-l sm:border-border sm:pl-8">
                {filtered.map((release) => (
                  <li
                    key={release.id}
                    ref={(node) => {
                      releaseRefs.current[release.id] = node;
                    }}
                    className="relative scroll-mt-4"
                  >
                    <span
                      aria-hidden
                      className={clsx(
                        'absolute -left-[38px] top-5 hidden size-3 rounded-full border-2 border-surface sm:block',
                        isUnseen(release) ? 'bg-primary' : 'bg-border'
                      )}
                    />
                    <ReleasePageSection
                      release={release}
                      isUnseen={isUnseen(release)}
                      onPlay={playVideo}
                    />
                  </li>
                ))}
              </ol>
            </div>
          </div>
        )}
      </div>
      <ReleaseVideoModal
        activeVideo={activeVideo}
        activeVideoSrc={activeVideoSrc}
        isVideoLoading={isVideoLoading}
        embed={embed}
        onClose={closeVideo}
      />
    </div>
  );
}

const EmptyState: React.FC<{ title: string; description: string }> = ({
  title,
  description
}) => (
  <div className="flex flex-col items-center rounded-2xl border border-dashed border-border bg-card px-6 py-14 text-center">
    <Icon
      name="staroutline"
      strokeWidth="2"
      className="icon-wrapper mb-3 size-8 stroke-muted-foreground"
    />
    <h2 className="text-base font-semibold text-foreground">{title}</h2>
    <p className="mt-1 max-w-sm text-sm text-muted-foreground">{description}</p>
  </div>
);
