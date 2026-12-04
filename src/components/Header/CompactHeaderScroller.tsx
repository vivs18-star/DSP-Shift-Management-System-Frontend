import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type ReactNode
} from 'react';

import Icon from '@lib/Common/Icon';
import clsx from 'clsx';

export const HEADER_SCROLL_ITEM_ATTR = 'data-header-scroll-item';

type CompactHeaderScrollerProps = {
  children: ReactNode;
  className?: string;
};

const scrollByElement = (scroller: HTMLElement, direction: -1 | 1) => {
  const items = Array.from(
    scroller.querySelectorAll<HTMLElement>(`[${HEADER_SCROLL_ITEM_ATTR}]`)
  );
  if (!items.length) return;

  const scrollerRect = scroller.getBoundingClientRect();
  const epsilon = 4;

  if (direction === 1) {
    const next = items.find(
      (item) =>
        item.getBoundingClientRect().right > scrollerRect.right + epsilon
    );
    if (!next) return;
    const delta =
      next.getBoundingClientRect().left -
      scrollerRect.left +
      scroller.scrollLeft;
    scroller.scrollTo({ left: Math.max(0, delta), behavior: 'smooth' });
    return;
  }

  const prev = [...items]
    .reverse()
    .find(
      (item) => item.getBoundingClientRect().left < scrollerRect.left - epsilon
    );
  if (!prev) return;
  const delta =
    prev.getBoundingClientRect().left - scrollerRect.left + scroller.scrollLeft;
  scroller.scrollTo({ left: Math.max(0, delta), behavior: 'smooth' });
};

const CompactHeaderScroller = ({
  children,
  className
}: CompactHeaderScrollerProps) => {
  const scrollerRef = useRef<HTMLDivElement>(null);
  const [canScrollLeft, setCanScrollLeft] = useState(false);
  const [canScrollRight, setCanScrollRight] = useState(false);

  const updateScrollState = useCallback(() => {
    const el = scrollerRef.current;
    if (!el) {
      setCanScrollLeft(false);
      setCanScrollRight(false);
      return;
    }
    const maxScroll = el.scrollWidth - el.clientWidth;
    const left = el.scrollLeft;
    setCanScrollLeft(left > 2);
    setCanScrollRight(left < maxScroll - 2);
  }, []);

  useEffect(() => {
    const el = scrollerRef.current;
    if (!el) return;

    updateScrollState();
    el.addEventListener('scroll', updateScrollState, { passive: true });
    const observer = new ResizeObserver(() => updateScrollState());
    observer.observe(el);
    if (el.firstElementChild) observer.observe(el.firstElementChild);

    return () => {
      el.removeEventListener('scroll', updateScrollState);
      observer.disconnect();
    };
  }, [updateScrollState, children]);

  const showArrows = canScrollLeft || canScrollRight;

  return (
    <div className={clsx('flex min-w-0 flex-1 items-center gap-1', className)}>
      {showArrows ? (
        <button
          type="button"
          aria-label="Scroll header left"
          disabled={!canScrollLeft}
          onClick={() => {
            const el = scrollerRef.current;
            if (el) scrollByElement(el, -1);
          }}
          className={clsx(
            'flex size-7 shrink-0 items-center justify-center rounded-full border border-border bg-white text-grey500 shadow-sm transition-opacity dark:border-base200 dark:bg-base400 dark:text-grey300',
            canScrollLeft
              ? 'opacity-100 hover:bg-grey100 dark:hover:bg-base300'
              : 'pointer-events-none opacity-35'
          )}
        >
          <Icon name="previousarrow" className="icon-wrapper size-3.5" />
        </button>
      ) : null}

      <div
        ref={scrollerRef}
        className="min-w-0 flex-1 overflow-x-auto overscroll-x-contain scroll-smooth scrollbar-none [-webkit-overflow-scrolling:touch]"
      >
        <div className="ml-auto flex w-max min-w-full items-center justify-end gap-3">
          {children}
        </div>
      </div>

      {showArrows ? (
        <button
          type="button"
          aria-label="Scroll header right"
          disabled={!canScrollRight}
          onClick={() => {
            const el = scrollerRef.current;
            if (el) scrollByElement(el, 1);
          }}
          className={clsx(
            'flex size-7 shrink-0 items-center justify-center rounded-full border border-border bg-white text-grey500 shadow-sm transition-opacity dark:border-base200 dark:bg-base400 dark:text-grey300',
            canScrollRight
              ? 'opacity-100 hover:bg-grey100 dark:hover:bg-base300'
              : 'pointer-events-none opacity-35'
          )}
        >
          <Icon name="nextarrow" className="icon-wrapper size-3.5" />
        </button>
      ) : null}
    </div>
  );
};

export default CompactHeaderScroller;
