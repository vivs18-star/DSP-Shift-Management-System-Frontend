import ReleaseUpdateRow from '@features/releaseUpdates/ReleaseUpdateRow';
import { formatReleaseDate } from '@features/releaseUpdates/releaseUtils';

import type {
  ReleaseDTO,
  ReleaseUpdateDTO
} from '@api/types/release-update.dto';

type Props = {
  release: ReleaseDTO;
  onPlay: (item: ReleaseUpdateDTO) => void;
};

/**
 * One release block inside the What's New login popup. Shared by the popup
 * itself and the admin preview so both always render the same markup.
 */
const ReleasePopupSection: React.FC<Props> = ({ release, onPlay }) => (
  <section className="rounded-xl border border-border bg-card p-3 sm:p-4">
    <div className="mb-3 flex flex-wrap items-start justify-between gap-2">
      <div>
        <h3 className="font-semibold text-foreground">
          {release.title || `Release ${release.version}`}
        </h3>
        <p className="text-xs text-muted-foreground">
          v{release.version} · {formatReleaseDate(release.releasedAt)}
        </p>
      </div>
      <span className="rounded bg-muted px-2 py-1 text-xs font-medium text-muted-foreground">
        {release.updates.length}{' '}
        {release.updates.length === 1 ? 'update' : 'updates'}
      </span>
    </div>
    <div className="flex flex-col gap-2">
      {release.updates.map((item) => (
        <ReleaseUpdateRow key={item.id} item={item} onPlay={onPlay} />
      ))}
    </div>
  </section>
);

export default ReleasePopupSection;
