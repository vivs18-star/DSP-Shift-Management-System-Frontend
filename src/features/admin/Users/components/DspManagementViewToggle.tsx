import Button from '@lib/Common/Button';
import clsx from 'clsx';
import { useTranslation } from 'react-i18next';

export type DspManagementViewMode = 'county' | 'all';

type Props = {
  value: DspManagementViewMode;
  onChange: (mode: DspManagementViewMode) => void;
  className?: string;
};

const DspManagementViewToggle = ({ value, onChange, className }: Props) => {
  const { t } = useTranslation('users');

  const options: { id: DspManagementViewMode; label: string }[] = [
    { id: 'all', label: t('managementViews.allDsps') },
    { id: 'county', label: t('managementViews.countyView') }
  ];

  return (
    <div
      className={clsx(
        'flex shrink-0 rounded-xl bg-Gray-100 gap-1 p-1 w-full sm:w-auto',
        className
      )}
      role="group"
      aria-label={t('managementViews.groupLabel')}
    >
      {options.map((option) => {
        const selected = value === option.id;
        return (
          <Button
            key={option.id}
            type="button"
            variant="none"
            aria-pressed={selected}
            onClick={() => onChange(option.id)}
            title={option.label}
            className={clsx(
              'rounded-lg! px-3! py-2! text-sm font-medium transition-all flex-1 sm:flex-none whitespace-nowrap',
              selected
                ? 'bg-primary text-white shadow-sm'
                : 'text-muted-foreground hover:bg-card/50'
            )}
          >
            {option.label}
          </Button>
        );
      })}
    </div>
  );
};

export default DspManagementViewToggle;
