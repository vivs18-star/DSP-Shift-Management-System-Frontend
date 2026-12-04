import { UserDTO } from '@api/types/user.dto';
import { SHIFT_STATUS, USER_STATUS } from '@constant/index';
import { formatTime12Hour } from '@helper/dateUtils';
import { gridActionDeleteButtonClass } from '@lib/Common/actionIconButtonClasses';
import Button from '@lib/Common/Button';
import Chip from '@lib/Common/Chip';
import DataNotFound from '@lib/Common/ErrorBoundary/DataNotFound';
import Icon from '@lib/Common/Icon';
import Skeleton from '@lib/Common/Skeleton';
import Tooltip from '@lib/Common/Tooltip';
import clsx from 'clsx';
import { useTranslation } from 'react-i18next';

const gridActionButtonClass =
  'p-1.5! rounded-md border border-blacklight text-muted-foreground bg-transparent hover:bg-primarybtn hover:text-white transition-all duration-300 ease-in-out';

const UserGridView = ({
  data,
  isLoading,
  totalCount,
  onEditClick,
  onViewDetailsClick,
  onDeleteClick,
  onAssignClientClick,
  onToggleStatusClick,
  onAvailabilityClick
}: {
  data: UserDTO[];
  isLoading?: boolean;
  totalCount: number;
  onEditClick?: (id: string) => void;
  onViewDetailsClick?: (id: string) => void;
  onDeleteClick?: (id: string) => void;
  onAssignClientClick?: (id: string) => void;
  onToggleStatusClick?: (user: UserDTO) => void;
  onAvailabilityClick?: (id: string) => void;
}) => {
  const { t } = useTranslation('users');

  const hasAnyAction =
    onViewDetailsClick ||
    onEditClick ||
    onAssignClientClick ||
    onToggleStatusClick ||
    onAvailabilityClick ||
    onDeleteClick;

  if (isLoading) {
    return (
      <div className="w-full bg-card border border-border rounded-10px p-4 sm:p-5">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {Array.from({ length: 4 }).map((_, i) => (
            <div
              key={`dsp-grid-skel-${i}`}
              className="border border-border rounded-10px p-4 sm:p-5 flex flex-col gap-4"
            >
              <div className="flex justify-between gap-3">
                <Skeleton count={1} className="h-5 w-2/3" />
                <div className="flex gap-2">
                  <Skeleton count={1} className="h-9 w-9 rounded-md" />
                  <Skeleton count={1} className="h-9 w-9 rounded-md" />
                </div>
              </div>
              <Skeleton count={1} className="h-4 w-24" />
              <Skeleton count={1} className="h-4 w-full" />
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
    <div className="grid grid-cols-1 md:grid-cols-2 gap-4 md:gap-5">
      {data.map((item) => {
        const assignedClients =
          item.caregiverPatients?.flatMap((cp) => {
            const patient = cp?.patient;
            if (!patient?.id) return [];
            const label =
              `${patient.firstName || ''} ${patient.lastName || ''}`.trim();
            return [{ id: patient.id, label: label || '-' }];
          }) ?? [];

        const openDetails = () => {
          if (item.id && onViewDetailsClick) {
            onViewDetailsClick(item.id);
          }
        };

        return (
          <div
            key={item.id}
            onClick={onViewDetailsClick ? openDetails : undefined}
            className={clsx(
              'border rounded-10px p-4 sm:p-5 flex flex-col gap-2.5 h-full',
              item.currentVisit?.status === SHIFT_STATUS.PENDING_CLOCKIN
                ? 'bg-[#FFFBEB] border-l-[3px] border-l-[#F2A65A] border-border dark:bg-amber-950/10'
                : 'bg-card border-border',
              onViewDetailsClick &&
                'cursor-pointer hover:bg-muted/25 transition-colors'
            )}
          >
            <div className="flex items-start justify-between gap-4">
              <div className="flex min-w-0 flex-col gap-2.5 items-start">
                <h6 className="text-base font-semibold leading-5 text-foreground min-w-0">
                  {item.firstName} {item.lastName}
                </h6>

                <div
                  className={clsx(
                    'text-13px font-semibold px-2.5 py-0.5 rounded-full uppercase',
                    item.status === USER_STATUS.ACTIVE
                      ? 'bg-green-500/10 text-green-700 dark:text-green-400 border border-green-500/40'
                      : item.status === USER_STATUS.INVITED
                        ? 'bg-invitedlight text-invited dark:bg-amber-500/10 dark:text-amber-400 dark:border dark:border-amber-500/40'
                        : 'bg-red-500/10 text-red-700 dark:text-red-400 border border-red-500/40'
                  )}
                >
                  <span>
                    {t(`status.${item.status}`, { defaultValue: item.status })}
                  </span>
                </div>
              </div>

              {hasAnyAction && (
                <div
                  className="flex items-center gap-2.5 shrink-0 flex-wrap justify-end max-w-[min(100%,280px)]"
                  onClick={(e) => e.stopPropagation()}
                  onKeyDown={(e) => e.stopPropagation()}
                >
                  {onViewDetailsClick && (
                    <Tooltip
                      content={<>{t('tooltips.viewDetails')}</>}
                      placement="top"
                    >
                      <span className="inline-block">
                        <Button
                          variant="none"
                          className={gridActionButtonClass}
                          onClick={() =>
                            item.id && onViewDetailsClick(item.id)
                          }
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
                          className={gridActionButtonClass}
                          onClick={() => item.id && onEditClick(item.id)}
                          icon={
                            <Icon name="edit" className="icon-wrapper w-4 h-4" />
                          }
                        />
                      </span>
                    </Tooltip>
                  )}
                  {onToggleStatusClick && (
                    <Tooltip
                      content={<>{t('tooltips.toggleStatus')}</>}
                      placement="top"
                    >
                      <span className="inline-block">
                        <Button
                          variant="none"
                          className={gridActionButtonClass}
                          onClick={() =>
                            item.id && onToggleStatusClick(item)
                          }
                          icon={
                            <Icon
                              name="successlight"
                              className="icon-wrapper w-4 h-4"
                            />
                          }
                        />
                      </span>
                    </Tooltip>
                  )}
                  {onAssignClientClick && (
                    <Tooltip
                      content={<>{t('tooltips.assignClient')}</>}
                      placement="top"
                    >
                      <span className="inline-block">
                        <Button
                          variant="none"
                          className={gridActionButtonClass}
                          onClick={() =>
                            item.id && onAssignClientClick(item.id)
                          }
                          icon={
                            <Icon
                              name="clientmanagement"
                              className="icon-wrapper w-4 h-4"
                            />
                          }
                        />
                      </span>
                    </Tooltip>
                  )}
                  {onAvailabilityClick && (
                    <Tooltip
                      content={<>{t('tooltips.availability')}</>}
                      placement="top"
                    >
                      <span className="inline-block">
                        <Button
                          variant="none"
                          className={gridActionButtonClass}
                          onClick={() =>
                            item.id && onAvailabilityClick(item.id)
                          }
                          icon={
                            <Icon
                              name="calendar"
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

            {item.currentVisit &&
              (() => {
                const allVisits = item.currentVisits ?? [item.currentVisit];
                const runningVisits = allVisits.filter(
                  (v) => v.status === SHIFT_STATUS.RUNNING
                );
                const pendingVisits = allVisits.filter(
                  (v) => v.status === SHIFT_STATUS.PENDING_CLOCKIN
                );
                const hasRunning = runningVisits.length > 0;
                const hasPending = pendingVisits.length > 0;

                return (
                  <div className="flex flex-col gap-2">
                    {hasRunning && (
                      <div className="rounded-lg px-3 py-2.5 text-sm border bg-green-50 border-green-200 dark:bg-green-950/20 dark:border-green-800">
                        <div className="flex flex-col gap-1">
                          <span className="inline-flex items-center gap-1 text-xs font-semibold text-green-800 dark:text-green-400">
                            <span className="w-1.5 h-1.5 rounded-full bg-green-500 animate-pulse" />
                            {t('status.clientCare')}
                          </span>
                          <div className="flex flex-wrap items-center gap-1">
                            <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-medium bg-green-100 text-green-800 border border-green-200 dark:bg-green-900/30 dark:text-green-300 dark:border-green-700">
                              {runningVisits[0].clientName}
                            </span>
                            {runningVisits.length > 1 && (
                              <Tooltip
                                content={
                                  <div className="flex flex-col gap-1.5 py-0.5">
                                    {runningVisits.slice(1).map((v, i) => (
                                      <span
                                        key={i}
                                        className="text-xs text-white"
                                      >
                                        {v.clientName}
                                      </span>
                                    ))}
                                  </div>
                                }
                              >
                                <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-medium bg-green-100 text-green-800 border border-green-200 dark:bg-green-900/30 dark:text-green-300 dark:border-green-700 cursor-default">
                                  {t('status.more', {
                                    count: runningVisits.length - 1
                                  })}
                                </span>
                              </Tooltip>
                            )}
                          </div>
                          <span className="text-[11px] text-muted-foreground">
                            {t('status.since', {
                              time: formatTime12Hour(runningVisits[0].startedAt)
                            })}
                          </span>
                        </div>
                      </div>
                    )}
                    {hasPending && (
                      <div className="rounded-lg px-3 py-2.5 text-sm border bg-amber-50 border-amber-200 dark:bg-amber-950/20 dark:border-amber-800">
                        <div className="flex flex-col gap-1">
                          <span className="inline-flex items-center gap-1 text-xs font-semibold text-amber-800 dark:text-amber-400">
                            <span aria-hidden>⏳</span>{' '}
                            {t('status.pendingClockin')}
                          </span>
                          <div className="flex flex-wrap items-center gap-1">
                            <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-medium bg-amber-100 text-amber-800 border border-amber-200 dark:bg-amber-900/30 dark:text-amber-300 dark:border-amber-700">
                              {pendingVisits[0].clientName}
                            </span>
                            {pendingVisits.length > 1 && (
                              <Tooltip
                                content={
                                  <div className="flex flex-col gap-1.5 py-0.5">
                                    {pendingVisits.slice(1).map((v, i) => (
                                      <span
                                        key={i}
                                        className="text-xs text-white"
                                      >
                                        {v.clientName}
                                        {v.queuePosition
                                          ? ` (#${v.queuePosition})`
                                          : ''}
                                      </span>
                                    ))}
                                  </div>
                                }
                              >
                                <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-medium bg-amber-100 text-amber-800 border border-amber-200 dark:bg-amber-900/30 dark:text-amber-300 dark:border-amber-700 cursor-default">
                                  {t('status.more', {
                                    count: pendingVisits.length - 1
                                  })}
                                </span>
                              </Tooltip>
                            )}
                          </div>
                          <span className="text-[11px] text-amber-700 dark:text-amber-500">
                            {t('status.inQueue', {
                              position: pendingVisits[0].queuePosition
                            })}
                            {pendingVisits[0].waitTime
                              ? ` · ${pendingVisits[0].waitTime}`
                              : ''}
                          </span>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })()}

            <div className="flex flex-wrap items-center gap-x-1.5 gap-y-2 text-sm mt-auto">
              <span className="text-muted-foreground shrink-0">
                {t('status.assignedClients')}
              </span>
              {assignedClients.length ? (
                <Chip items={assignedClients} />
              ) : item.clientCount ? (
                <span className="text-foreground font-medium">
                  {item.clientCount}
                </span>
              ) : (
                <span className="text-muted-foreground">-</span>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
};

export default UserGridView;
