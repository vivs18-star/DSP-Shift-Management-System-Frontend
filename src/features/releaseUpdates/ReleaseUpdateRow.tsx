import ReleaseSummary from '@features/releaseUpdates/ReleaseSummary';
import { categoryBadgeClass } from '@features/releaseUpdates/releaseUtils';
import Icon from '@lib/Common/Icon';
import clsx from 'clsx';

import type { ReleaseUpdateDTO } from '@api/types/release-update.dto';

type Props = {
  item: ReleaseUpdateDTO;
  onPlay: (item: ReleaseUpdateDTO) => void;
  /** The page has room for full summaries; the popup clamps them. */
  expandedSummary?: boolean;
};

const ReleaseUpdateRow: React.FC<Props> = ({
  item,
  onPlay,
  expandedSummary
}) => (
  <div className="rounded-xl border border-border bg-background/60 px-3 py-3 transition hover:border-primary/40">
    <div className="flex items-start gap-3">
      <div className="min-w-0 flex-1">
        <div className="mb-1 flex flex-wrap items-center gap-2">
          <span
            className={clsx(
              'inline-flex items-center rounded-md border px-2 py-0.5 text-[11px] font-semibold',
              categoryBadgeClass(item.category)
            )}
          >
            {item.category}
          </span>
          {item.module ? (
            <span className="inline-flex items-center rounded-md border border-border bg-muted/60 px-2 py-0.5 text-[11px] font-medium text-muted-foreground">
              {item.module}
            </span>
          ) : null}
          {!item.viewed ? (
            <span className="inline-flex items-center rounded-md bg-primary/10 px-2 py-0.5 text-[11px] font-semibold text-primary">
              New
            </span>
          ) : null}
        </div>
        <h4 className="text-sm font-semibold text-foreground">{item.title}</h4>
        <ReleaseSummary
          summary={item.summary}
          alwaysExpanded={expandedSummary}
        />
      </div>
      <div className="flex shrink-0 items-center gap-2">
        {item.docsUrl ? (
          <a
            href={item.docsUrl}
            target="_blank"
            rel="noreferrer"
            title="Open documentation"
            aria-label={`Open documentation for ${item.title}`}
            className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-border bg-muted/40 text-foreground transition hover:bg-muted"
          >
            <Icon
              name="filetext"
              strokeWidth="2"
              className="icon-wrapper h-5 w-5 stroke-current"
            />
          </a>
        ) : null}
        {item.hasVideo ? (
          <button
            type="button"
            title="Watch walkthrough"
            aria-label={`Watch video for ${item.title}`}
            className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-border bg-muted/40 text-foreground transition hover:bg-muted"
            onClick={() => onPlay(item)}
          >
            <Icon
              name="circleplay"
              strokeWidth="2"
              className="icon-wrapper h-5 w-5 stroke-current"
            />
          </button>
        ) : null}
      </div>
    </div>
  </div>
);

export default ReleaseUpdateRow;
