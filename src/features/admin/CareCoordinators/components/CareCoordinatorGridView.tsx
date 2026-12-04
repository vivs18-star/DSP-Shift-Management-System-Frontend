import {
  CareCoordinatorDTO,
  COORDINATOR_TYPE_LABELS,
  CoordinatorType
} from '@api/types/careCoordinator.dto';
import { gridActionDeleteButtonClass } from '@lib/Common/actionIconButtonClasses';
import Button from '@lib/Common/Button';
import DataNotFound from '@lib/Common/ErrorBoundary/DataNotFound';
import Icon from '@lib/Common/Icon';
import Skeleton from '@lib/Common/Skeleton';
import Tooltip from '@lib/Common/Tooltip';
import clsx from 'clsx';
import { useTranslation } from 'react-i18next';

const gridActionButtonClass =
  'p-1.5! rounded-md border border-blacklight text-muted-foreground bg-transparent hover:bg-primarybtn hover:text-white transition-all duration-300 ease-in-out';

const CareCoordinatorGridView = ({
  data,
  isLoading,
  totalCount,
  onViewClick,
  onEditClick,
  onDeleteClick
}: {
  data: Partial<CareCoordinatorDTO>[];
  isLoading?: boolean;
  totalCount: number;
  onViewClick?: (id: string) => void;
  onEditClick?: (id: string) => void;
  onDeleteClick?: (id: string) => void;
}) => {
  const { t } = useTranslation('careCoordinators');
  if (isLoading) {
    return (
      <div className="w-full bg-card border border-border rounded-10px p-4 sm:p-5">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {Array.from({ length: 4 }).map((_, i) => (
            <div
              key={`cc-grid-skel-${i}`}
              className="border border-border rounded-10px p-4 sm:p-5 flex flex-col gap-4"
            >
              <Skeleton count={1} className="h-5 w-2/3" />
              <Skeleton count={1} className="h-4 w-full" />
              <Skeleton count={1} className="h-4 w-1/2" />
              <div className="flex justify-end gap-3">
                <Skeleton count={1} className="h-9 w-9 rounded-md" />
                <Skeleton count={1} className="h-9 w-9 rounded-md" />
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (totalCount === 0) {
    return (
      <div className="flex min-h-[min(50vh,420px)] w-full flex-col items-center justify-center rounded-10px border border-border bg-card px-6">
        <DataNotFound parentClassName="!py-0 text-center gap-6 max-w-md" />
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
      {data.map((item) => {
        const typeKey = item.type as CoordinatorType | undefined;
        const typeLabel = typeKey
          ? (COORDINATOR_TYPE_LABELS[typeKey] ?? typeKey)
          : '-';

        return (
          <div
            key={item.id}
            onClick={
              onViewClick && item.id ? () => onViewClick(item.id!) : undefined
            }
            className={clsx(
              'bg-card border border-border rounded-10px p-4 sm:p-5 flex flex-col gap-5',
              onViewClick &&
                'cursor-pointer hover:bg-muted/25 transition-colors'
            )}
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex flex-col gap-1.5 min-w-0">
                <h6 className="text-base font-semibold leading-5 text-foreground">
                  {item.firstName} {item.lastName}
                </h6>
                <p className="text-sm font-normal leading-5 text-muted-foreground truncate">
                  {item.email || '-'}
                </p>
                <p className="text-sm text-muted-foreground">
                  <span className="text-muted-foreground">Type: </span>
                  {typeLabel}
                </p>
                <p className="text-sm text-muted-foreground">
                  <span className="text-muted-foreground">Clients: </span>
                  {item.clientCount ?? 0}
                </p>
              </div>
              {(onViewClick || onEditClick || onDeleteClick) && (
                <div
                  className="flex items-center gap-3 shrink-0"
                  onClick={(e) => e.stopPropagation()}
                  onKeyDown={(e) => e.stopPropagation()}
                >
                  {onViewClick && (
                    <Tooltip
                      content={<>{t('tooltips.view')}</>}
                      placement="top"
                    >
                      <span className="inline-block">
                        <Button
                          variant="none"
                          className={gridActionButtonClass}
                          onClick={() => item.id && onViewClick(item.id)}
                          icon={
                            <Icon name="eye" className="icon-wrapper w-4 h-4" />
                          }
                        />
                      </span>
                    </Tooltip>
                  )}
                  {onEditClick && (
                    <Tooltip
                      content={<>{t('tooltips.edit')}</>}
                      placement="top"
                    >
                      <span className="inline-block">
                        <Button
                          variant="none"
                          className="p-1.5! rounded-md border border-blacklight text-muted-foreground bg-transparent hover:bg-primarybtn hover:text-white transition-all duration-300 ease-in-out"
                          onClick={() => item.id && onEditClick(item.id)}
                          icon={
                            <Icon
                              name="edit"
                              className="icon-wrapper w-4 h-4"
                            />
                          }
                        />
                      </span>
                    </Tooltip>
                  )}
                  {onDeleteClick && (
                    <Tooltip
                      content={<>{t('tooltips.delete')}</>}
                      placement="top"
                    >
                      <span className="inline-block">
                        <Button
                          variant="none"
                          className={gridActionDeleteButtonClass}
                          onClick={() => item.id && onDeleteClick(item.id)}
                          icon={
                            <Icon
                              name="delete"
                              className="icon-wrapper w-4 h-4"
                            />
                          }
                        />
                      </span>
                    </Tooltip>
                  )}
                </div>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
};

export default CareCoordinatorGridView;
