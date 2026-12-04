import Button from '@lib/Common/Button';
import Icon from '@lib/Common/Icon';
import clsx from 'clsx';
import { useTranslation } from 'react-i18next';

export interface ViewModeToggleProps {
  isListView: boolean;
  onSelectGrid: () => void;
  onSelectList: () => void;
  appearance?: 'buttons' | 'segmented';
  className?: string;
}

const ViewModeToggle = ({
  isListView,
  onSelectGrid,
  onSelectList,
  appearance = 'buttons',
  className
}: ViewModeToggleProps) => {
  const { t } = useTranslation('common');

  if (appearance === 'segmented') {
    return (
      <div
        className={clsx(
          'flex shrink-0 rounded-xl bg-Gray-100 gap-1 p-1',
          className
        )}
      >
        <Button
          type="button"
          variant="none"
          aria-label={t('viewMode.gridView')}
          aria-pressed={!isListView}
          onClick={onSelectGrid}
          isIconFirst
          icon={
            <Icon
              name="gridview"
              className={clsx(
                'w-5 h-5',
                !isListView ? 'text-white' : 'text-muted-foreground'
              )}
            />
          }
          className={clsx(
            'rounded-lg! p-2! transition-all',
            !isListView ? 'bg-primary shadow-sm' : 'hover:bg-card/50'
          )}
        />
        <Button
          type="button"
          variant="none"
          aria-label={t('viewMode.listView')}
          aria-pressed={isListView}
          onClick={onSelectList}
          isIconFirst
          icon={
            <Icon
              name="listview"
              className={clsx(
                'w-5 h-5',
                isListView ? 'text-white' : 'text-muted-foreground'
              )}
            />
          }
          className={clsx(
            'rounded-lg! p-2! transition-all',
            isListView ? 'bg-primary shadow-sm' : 'hover:bg-card/50'
          )}
        />
      </div>
    );
  }

  return (
    <div className={clsx('flex shrink-0 items-center gap-2', className)}>
      <Button
        type="button"
        variant={isListView ? 'none' : 'filled'}
        aria-label={t('viewMode.gridView')}
        aria-pressed={!isListView}
        onClick={onSelectGrid}
        isIconFirst
        icon={<Icon name="gridview" className="icon-wrapper h-4 w-4" />}
        className={clsx(
          'rounded-xl! px-3.5!',
          isListView ? 'border border-border bg-card text-muted-foreground' : ''
        )}
      />
      <Button
        type="button"
        variant={isListView ? 'filled' : 'none'}
        aria-label={t('viewMode.listView')}
        aria-pressed={isListView}
        onClick={onSelectList}
        isIconFirst
        icon={<Icon name="listview" className="icon-wrapper h-4 w-4" />}
        className={clsx(
          'rounded-xl! px-3.5!',
          isListView ? '' : 'border border-border bg-card text-muted-foreground'
        )}
      />
    </div>
  );
};

export default ViewModeToggle;
