import { useEffect, useRef, useState } from 'react';

import MarkdownText from '@lib/Common/MarkdownText';
import clsx from 'clsx';

/** Collapsed height cap, in px, before a "Show more" toggle appears. */
const COLLAPSED_MAX_HEIGHT = 132;

type Props = {
  summary: string;
  /** Skips the clamp where space is not constrained, such as the video modal. */
  alwaysExpanded?: boolean;
};

const ReleaseSummary: React.FC<Props> = ({ summary, alwaysExpanded }) => {
  const contentRef = useRef<HTMLDivElement>(null);
  const [isExpanded, setIsExpanded] = useState(false);
  const [canCollapse, setCanCollapse] = useState(false);

  useEffect(() => {
    if (alwaysExpanded) return;
    const element = contentRef.current;
    if (!element) return;
    setCanCollapse(element.scrollHeight > COLLAPSED_MAX_HEIGHT + 8);
  }, [summary, alwaysExpanded]);

  const isClamped = !alwaysExpanded && canCollapse && !isExpanded;

  return (
    <div className="mt-1">
      <div className="relative">
        <div
          ref={contentRef}
          style={isClamped ? { maxHeight: COLLAPSED_MAX_HEIGHT } : undefined}
          className={clsx(
            'text-sm text-muted-foreground',
            isClamped && 'overflow-hidden'
          )}
        >
          <MarkdownText content={summary} />
        </div>
        {isClamped ? (
          <div className="pointer-events-none absolute inset-x-0 bottom-0 h-10 bg-gradient-to-t from-background/95 to-transparent" />
        ) : null}
      </div>
      {!alwaysExpanded && canCollapse ? (
        <button
          type="button"
          onClick={() => setIsExpanded((current) => !current)}
          className="mt-1 text-xs font-semibold text-primary underline-offset-2 hover:underline"
        >
          {isExpanded ? 'Show less' : 'Show more'}
        </button>
      ) : null}
    </div>
  );
};

export default ReleaseSummary;
