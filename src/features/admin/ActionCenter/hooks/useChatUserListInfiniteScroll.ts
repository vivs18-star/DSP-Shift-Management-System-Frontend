import { useCallback, useEffect, useLayoutEffect, useRef } from 'react';

type UseChatUserListInfiniteScrollParams = {
  enabled: boolean;
  hasNextPage: boolean;
  isFetchingNextPage: boolean;
  fetchNextPage: () => Promise<unknown>;
  itemCount: number;
};

export function useChatUserListInfiniteScroll({
  enabled,
  hasNextPage,
  isFetchingNextPage,
  fetchNextPage,
  itemCount
}: UseChatUserListInfiniteScrollParams) {
  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const loadMoreSentinelRef = useRef<HTMLDivElement>(null);

  const tryFetchNextPage = useCallback(() => {
    if (!enabled || !hasNextPage || isFetchingNextPage) return;
    void fetchNextPage();
  }, [enabled, fetchNextPage, hasNextPage, isFetchingNextPage]);

  const handleScroll = useCallback(
    (event: React.UIEvent<HTMLDivElement>) => {
      if (!hasNextPage || isFetchingNextPage) return;

      const target = event.currentTarget;
      const nearBottom =
        target.scrollHeight - target.scrollTop - target.clientHeight < 80;
      if (nearBottom) {
        tryFetchNextPage();
      }
    },
    [hasNextPage, isFetchingNextPage, tryFetchNextPage]
  );

  useLayoutEffect(() => {
    if (!enabled || !hasNextPage || isFetchingNextPage) return;

    const root = scrollContainerRef.current;
    if (!root) return;

    if (root.scrollHeight <= root.clientHeight + 4) {
      tryFetchNextPage();
    }
  }, [enabled, hasNextPage, isFetchingNextPage, itemCount, tryFetchNextPage]);

  useEffect(() => {
    if (!enabled || !hasNextPage) return;

    const root = scrollContainerRef.current;
    const sentinel = loadMoreSentinelRef.current;
    if (!root || !sentinel) return;

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          tryFetchNextPage();
        }
      },
      { root, rootMargin: '80px', threshold: 0 }
    );

    observer.observe(sentinel);
    return () => observer.disconnect();
  }, [enabled, hasNextPage, isFetchingNextPage, itemCount, tryFetchNextPage]);

  return {
    scrollContainerRef,
    loadMoreSentinelRef,
    handleScroll
  };
}
