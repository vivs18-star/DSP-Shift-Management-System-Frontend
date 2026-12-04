import ReleaseUpdateRow from '@features/releaseUpdates/ReleaseUpdateRow';
import { formatReleaseDate } from '@features/releaseUpdates/releaseUtils';

import type {
  ReleaseDTO,
  ReleaseUpdateDTO
} from '@api/types/release-update.dto';

type Props = {
  release: ReleaseDTO;
  isUnseen: boolean;
  onPlay: (item: ReleaseUpdateDTO) => void;
};

/**
 * One release card on the /whats-new page. Shared by the page and the admin
 * preview so both always render the same markup.
 */
const ReleasePageSection: React.FC<Props> = ({ release, isUnseen, onPlay }) => (
  <section className="rounded-2xl border border-border bg-card p-4 sm:p-5">
    <div className="mb-4 flex flex-wrap items-start justify-between gap-3 border-b border-border pb-3">
      <div className="min-w-0">
        <div className="flex flex-wrap items-center gap-2">
          <h2 className="text-lg font-semibold text-foreground">
            {release.title || `Release ${release.version}`}
          </h2>
          {isUnseen ? (
            <span className="rounded-full bg-primary/10 px-2 py-0.5 text-[11px] font-semibold text-primary">
              New
            </span>
          ) : null}
        </div>
        <p className="mt-0.5 flex flex-wrap items-center gap-x-2 text-xs text-muted-foreground">
          <span className="rounded bg-muted px-1.5 py-0.5 font-semibold text-foreground">
            v{release.version}
          </span>
          <span>{formatReleaseDate(release.releasedAt)}</span>
        </p>
      </div>
      <span className="shrink-0 rounded bg-muted px-2 py-1 text-xs font-medium text-muted-foreground">
        {release.updates.length}{' '}
        {release.updates.length === 1 ? 'update' : 'updates'}
      </span>
    </div>
    {/* Two columns on wide screens keeps summary line length readable. */}
    <div className="grid gap-3 xl:grid-cols-2">
      {release.updates.map((item) => (
        <ReleaseUpdateRow
          key={item.id}
          item={item}
          onPlay={onPlay}
          expandedSummary
        />
      ))}
    </div>
  </section>
);

export default ReleasePageSection;
