import { useShiftEvidenceList } from '@api/shiftEvidence';
import { formatDateTime12Hour } from '@helper/dateUtils';
import { DetailSectionSkeleton } from '@lib/Common/Skeleton';
import { useTranslation } from 'react-i18next';

import type { ShiftEvidenceDTO } from '@api/types/shiftEvidence.dto';

type Props = {
  visitId: string;
  viewerRole?: 'dsp' | 'admin' | 'family';
  /** When true, render nothing if there are no notepad entries (after load). */
  hideWhenEmpty?: boolean;
  /** `inline` matches admin completed-shift detail fields; `card` is the default section. */
  layout?: 'card' | 'inline';
};

const byNewestFirst = (a: ShiftEvidenceDTO, b: ShiftEvidenceDTO) =>
  new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();

const byOldestFirst = (a: ShiftEvidenceDTO, b: ShiftEvidenceDTO) =>
  new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime();

function formatNotepadBody(entries: ShiftEvidenceDTO[]): string {
  return entries
    .slice()
    .sort(byOldestFirst)
    .map((entry) => entry.content?.trim())
    .filter(Boolean)
    .join('\n\n');
}

export function ShiftNotepadReadOnly({
  visitId,
  viewerRole = 'dsp',
  hideWhenEmpty = false,
  layout = 'card'
}: Props) {
  const { t: tDsp } = useTranslation('dsp');
  const { t: tUsers } = useTranslation('users');
  const { data, isLoading } = useShiftEvidenceList(visitId, Boolean(visitId));
  const entries = (data ?? [])
    .filter((entry) => entry.type === 'NOTEPAD')
    .sort(byNewestFirst);

  const isAdmin = viewerRole === 'admin';
  const shouldHideWhenEmpty = hideWhenEmpty || isAdmin;

  if (isLoading) {
    if (shouldHideWhenEmpty) return null;
    return <DetailSectionSkeleton titleWidth="w-24" contentHeight="h-20" />;
  }

  if (entries.length === 0 && shouldHideWhenEmpty) {
    return null;
  }

  const title = isAdmin
    ? tUsers('modals.completedShifts.notes')
    : tDsp('visitDetails.documentation.notepadTitle');

  if (layout === 'inline') {
    return (
      <div className="flex flex-col gap-1.5">
        <p className="text-13px sm:text-sm font-normal leading-18px text-Gray-400">
          {title}
        </p>
        <div className="bg-muted break-all border border-border rounded-xl p-3 sm:p-4 text-13px sm:text-sm text-muted-foreground whitespace-pre-wrap">
          {formatNotepadBody(entries)}
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-4 bg-card border border-border p-4 sm:p-5 rounded-2xl">
      <h4 className="text-13px sm:text-sm font-semibold text-foreground uppercase tracking-wider">
        {title}
      </h4>

      {entries.length > 0 ? (
        <div className="border-t border-border pt-3 flex flex-col gap-3 max-h-64 overflow-y-auto">
          {entries.map((entry) => (
            <div
              key={entry.id}
              className="text-sm text-foreground leading-relaxed"
            >
              <p className="text-muted-foreground text-xs">
                {formatDateTime12Hour(entry.createdAt)}
                {' — '}
                {entry.createdByName ||
                  tDsp('visitDetails.documentation.unknownAuthor')}
                :
              </p>
              <p className="mt-1 break-words">{entry.content}</p>
            </div>
          ))}
        </div>
      ) : (
        <p className="rounded-xl border border-border bg-muted/30 px-4 py-5 text-13px sm:text-sm text-muted-foreground">
          {tDsp('visitDetails.documentation.noNotepadEntries')}
        </p>
      )}
    </div>
  );
}
