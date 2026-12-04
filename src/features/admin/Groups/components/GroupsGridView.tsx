import { GroupDTO } from '@api/types/group.dto';
import Button from '@lib/Common/Button';
import Icon from '@lib/Common/Icon';
import { GridViewSkeleton } from '@lib/Common/Skeleton';
import Tooltip from '@lib/Common/Tooltip';
import clsx from 'clsx';
import { useTranslation } from 'react-i18next';

interface GroupsGridViewProps {
  data: GroupDTO[];
  isLoading?: boolean;
  onEditClick?: (id: string) => void;
  onDeleteClick?: (id: string) => void;
}

const GroupsGridView = ({
  data,
  isLoading = false,
  onEditClick,
  onDeleteClick
}: GroupsGridViewProps) => {
  const { t } = useTranslation('groups');

  if (!isLoading && data.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center gap-3 bg-card rounded-20px p-10 border border-border min-h-[300px]">
        <Icon
          name="patientdouble"
          className="icon-wrapper w-12 h-12 text-muted-foreground"
        />
        <h3 className="text-lg font-semibold text-foreground">
          {t('grid.emptyTitle')}
        </h3>
        <p className="text-sm text-muted-foreground">
          {t('grid.emptyDescription')}
        </p>
      </div>
    );
  }

  if (isLoading) {
    return (
      <div className="min-h-[400px] rounded-xl border border-border bg-card p-4 sm:p-5">
        <GridViewSkeleton
          count={6}
          columns="grid-cols-1 md:grid-cols-2 lg:grid-cols-3"
        />
      </div>
    );
  }

  return (
    <div className="relative min-h-[400px]">
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {data.map((group) => {
          const memberNames = (group.members || [])
            .slice(0, 3)
            .map((m) => `${m.firstName} ${m.lastName}`);
          const extraCount = (group.members?.length || 0) - 3;
          const memberCount = group.memberCount ?? group.members?.length ?? 0;
          const statusLabel =
            group.status === 'active' ? t('statusActive') : t('statusInactive');

          return (
            <div
              key={group.id}
              className="bg-card border border-border rounded-xl p-5 flex flex-col gap-4 relative shadow-sm hover:shadow-md transition-shadow"
            >
              {(onEditClick || onDeleteClick) && (
                <div className="absolute top-5 right-5 flex items-center gap-2">
                  {onEditClick && (
                    <Tooltip
                      content={<>{t('tooltips.edit')}</>}
                      placement="top"
                    >
                      <span className="inline-block">
                        <Button
                          variant="none"
                          className="p-2! rounded-lg border border-border text-muted-foreground bg-card hover:bg-primary/10 transition-all"
                          onClick={() => onEditClick(group.id)}
                          icon={
                            <Icon
                              name="edit"
                              className="w-4 h-4 text-muted-foreground"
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
                          className="p-2! rounded-lg border border-red-500/40 text-red-500 dark:text-red-400 bg-transparent hover:bg-red-500/10 transition-all"
                          onClick={() => onDeleteClick(group.id)}
                          icon={<Icon name="close" className="w-4 h-4" />}
                        />
                      </span>
                    </Tooltip>
                  )}
                </div>
              )}

              <div className="flex flex-col gap-1 pr-20">
                <h6 className="text-base font-bold leading-6 text-foreground truncate">
                  {group.name}
                </h6>
                {group.description && (
                  <p className="text-sm text-muted-foreground line-clamp-2">
                    {group.description}
                  </p>
                )}
              </div>

              <div className="flex items-center gap-2 text-sm text-muted-foreground">
                <Icon
                  name="patientdouble"
                  className="icon-wrapper w-4 h-4 text-muted-foreground"
                />
                <span>{t('grid.membersCount', { count: memberCount })}</span>
              </div>

              {memberNames.length > 0 && (
                <p className="text-xs text-muted-foreground truncate">
                  {memberNames.join(', ')}
                  {extraCount > 0 &&
                    ` ${t('grid.moreMembers', { count: extraCount })}`}
                </p>
              )}

              <div className="flex items-center gap-2 mt-auto pt-2">
                <div
                  className={clsx(
                    'text-11px font-bold px-2.5 py-1 rounded uppercase tracking-wider',
                    group.status === 'active'
                      ? 'bg-green-500/10 text-green-700 dark:text-green-400 border border-green-500/40'
                      : 'bg-red-500/10 text-red-700 dark:text-red-400 border border-red-500/40'
                  )}
                >
                  {statusLabel}
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};

export default GroupsGridView;
