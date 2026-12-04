import type { ShiftFormFileNameDTO } from '@api/types/shiftForm.dto';
import Icon from '@lib/Common/Icon';
import { useTranslation } from 'react-i18next';

type ShiftFormsFilesSectionProps = {
  files: ShiftFormFileNameDTO[];
  isLoading?: boolean;
};

const ShiftFormsFilesSection = ({
  files,
  isLoading = false
}: ShiftFormsFilesSectionProps) => {
  const { t } = useTranslation('users');

  if (isLoading) {
    return (
      <div className="flex flex-col gap-3 mb-4">
        <div className="animate-pulse bg-muted rounded-xl h-16" />
      </div>
    );
  }

  if (!files.length) {
    return null;
  }

  return (
    <div className="flex flex-col gap-3 mb-5">
      <h5 className="text-sm font-semibold text-foreground">
        {t('modals.completedShifts.shiftFormsSectionTitle')}
      </h5>
      <ul className="flex flex-col gap-2 rounded-xl border border-border bg-card/40 p-3">
        {files.map((file, index) => (
          <li
            key={`${file.name}-${index}`}
            className="flex items-center gap-2 text-sm text-foreground"
          >
            <Icon
              name="doc"
              className="icon-wrapper w-4 h-4 shrink-0 text-muted-foreground"
            />
            <span className="min-w-0 truncate">{file.name}</span>
          </li>
        ))}
      </ul>
    </div>
  );
};

export default ShiftFormsFilesSection;
