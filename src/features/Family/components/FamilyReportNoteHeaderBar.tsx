import Button from '@lib/Common/Button';
import { useTranslation } from 'react-i18next';

import { useFamilyReportNote } from './FamilyReportNoteProvider';

type FamilyReportNoteHeaderBarProps = {
  compact?: boolean;
};

/** Sticky header action — mirrors DSP clock-in bar placement for Family users. */
export default function FamilyReportNoteHeaderBar({
  compact = false
}: FamilyReportNoteHeaderBarProps) {
  const { t } = useTranslation('layout');
  const { openReportNote } = useFamilyReportNote();

  return (
    <div
      className={
        compact
          ? 'flex shrink-0 items-center'
          : 'flex shrink-0 items-center gap-2'
      }
    >
      <Button
        variant="filled"
        title={t('family.reportIssue')}
        onClick={() => openReportNote()}
        className={
          compact
            ? 'whitespace-nowrap rounded-md px-3 py-1.5 text-xs font-semibold sm:text-sm'
            : 'whitespace-nowrap rounded-md px-4 py-2 text-sm font-semibold'
        }
      />
    </div>
  );
}
