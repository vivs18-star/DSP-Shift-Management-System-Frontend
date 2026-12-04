import { UserDTO } from '@api/types/user.dto';
import Button from '@lib/Common/Button';
import Icon from '@lib/Common/Icon';
import { GridViewSkeleton } from '@lib/Common/Skeleton';
import Tooltip from '@lib/Common/Tooltip';
import { currentUser } from '@redux/ducks/user';
import clsx from 'clsx';
import { useTranslation } from 'react-i18next';
import { useSelector } from 'react-redux';

import { formatRoleDisplayName } from '@/helper/roleDisplayName';

import NoData from './NoData';

const AllUsersGridView = ({
  data,
  isLoading = false,
  onViewClick,
  onEditClick,
  onDeleteClick,
  onReinviteClick
}: {
  data: UserDTO[];
  isLoading?: boolean;
  onViewClick?: (id: string) => void;
  onEditClick?: (id: string) => void;
  onDeleteClick?: (id: string) => void;
  onReinviteClick?: (id: string) => void;
  currentUserRole?: string;
}) => {
  const { t } = useTranslation('allUsers');
  const user = useSelector(currentUser);

  if (!isLoading && data.length === 0) {
    return <NoData />;
  }

  if (isLoading) {
    return (
      <div className="min-h-[400px] rounded-xl border border-border bg-card p-4 sm:p-5">
        <GridViewSkeleton
          count={4}
          columns="grid-cols-1 md:grid-cols-2 lg:grid-cols-2"
        />
      </div>
    );
  }

  return (
    <div className="relative min-h-[400px]">
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-2 gap-6">
        {data.map((item) => {
          const isTargetSuperAdmin = item.role?.slug === 'SUPERADMIN';

          // SuperAdmin can manage any user; others cannot edit/delete SuperAdmin accounts.
          const isActorSuperAdmin = user.role?.slug === 'SUPERADMIN';
          const canManage = isActorSuperAdmin || !isTargetSuperAdmin;

          const hasActions =
            onViewClick ||
            (canManage && (onEditClick || onDeleteClick || onReinviteClick));

          return (
            <div
              key={item.id}
              onClick={
                onViewClick && item.id ? () => onViewClick(item.id!) : undefined
              }
              className={clsx(
                'bg-card border border-border rounded-xl p-5 flex flex-col gap-6 relative shadow-sm hover:shadow-md transition-shadow',
                onViewClick && 'cursor-pointer'
              )}
            >
              {/* Top Right Actions */}
              {hasActions && (
                <div
                  className="absolute top-5 right-5 flex items-center gap-2"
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
                          className="p-2! rounded-lg border border-border text-muted-foreground bg-card hover:bg-primary/10 transition-all"
                          onClick={() => item.id && onViewClick(item.id)}
                          icon={
                            <Icon
                              name="eye"
                              className="w-4 h-4 text-muted-foreground"
                            />
                          }
                        />
                      </span>
                    </Tooltip>
                  )}
                  {canManage && onEditClick && (
                    <Tooltip content={<>Edit User</>} placement="top">
                      <span className="inline-block">
                        <Button
                          variant="none"
                          className="p-2! rounded-lg border border-border text-muted-foreground bg-card hover:bg-primary/10 transition-all"
                          onClick={() => item.id && onEditClick(item.id)}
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
                  {canManage &&
                    onReinviteClick &&
                    item.status === 'INVITED' && (
                      <Tooltip content={<>Reinvite User</>} placement="top">
                        <span className="inline-block">
                          <Button
                            variant="none"
                            className="p-2! rounded-lg border border-amber-500/40 text-amber-600 dark:text-amber-400 bg-transparent hover:bg-amber-500/10 transition-all"
                            onClick={() => item.id && onReinviteClick(item.id)}
                            icon={<Icon name="reset" className="w-4 h-4" />}
                          />
                        </span>
                      </Tooltip>
                    )}
                  {canManage && onDeleteClick && (
                    <Tooltip content={<>Delete User</>} placement="top">
                      <span className="inline-block">
                        <Button
                          variant="none"
                          className="p-2! rounded-lg border border-red-500/40 text-red-500 dark:text-red-400 bg-transparent hover:bg-red-500/10 transition-all"
                          onClick={() => item.id && onDeleteClick(item.id)}
                          icon={<Icon name="close" className="w-4 h-4" />}
                        />
                      </span>
                    </Tooltip>
                  )}
                </div>
              )}

              {/* User Info */}
              <div className="flex flex-col gap-1 pr-20">
                <h6 className="text-base font-bold leading-6 text-foreground">
                  {item.firstName} {item.lastName}
                </h6>
                <p className="text-sm font-normal leading-5 text-muted-foreground">
                  {item.email}
                </p>
              </div>

              {/* Tags at Bottom */}
              <div className="flex items-center gap-2 mt-auto pt-2">
                <div className="bg-purple-500/10 text-purple-700 dark:text-purple-300 border border-purple-500/40 text-11px font-bold px-2.5 py-1 rounded tracking-wider">
                  {formatRoleDisplayName(item.role?.name, item.role?.slug) ||
                    '-'}
                </div>
                <div
                  className={clsx(
                    'text-11px font-bold px-2.5 py-1 rounded uppercase tracking-wider',
                    item.status === 'ACTIVE'
                      ? 'bg-green-500/10 text-green-700 dark:text-green-400 border border-green-500/40'
                      : item.status === 'INVITED'
                        ? 'bg-invitedlight text-invited dark:bg-amber-500/10 dark:text-amber-400 dark:border dark:border-amber-500/40'
                        : 'bg-red-500/10 text-red-700 dark:text-red-400 border border-red-500/40'
                  )}
                >
                  {item.status === 'ACTIVE'
                    ? t('statusActive')
                    : item.status === 'INACTIVE'
                      ? t('statusInactive')
                      : item.status === 'INVITED'
                        ? t('statusInvited')
                        : item.status}
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};

export default AllUsersGridView;
