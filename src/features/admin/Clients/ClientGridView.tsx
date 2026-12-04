import { ClientDTO } from '@api/types/client.dto';
import { isUnityAdminClientName } from '@features/Caregiver/shared/unityAdminClient';
import { gridActionDeleteButtonClass } from '@lib/Common/actionIconButtonClasses';
import Button from '@lib/Common/Button';
import Chip from '@lib/Common/Chip';
import DataNotFound from '@lib/Common/ErrorBoundary/DataNotFound';
import Icon from '@lib/Common/Icon';
import { GridViewSkeleton } from '@lib/Common/Skeleton';
import Tooltip from '@lib/Common/Tooltip';
import clsx from 'clsx';
import { useTranslation } from 'react-i18next';

import { mapCaregiverPatientsToChipItems } from './mapCaregiverPatientsToChipItems';

const ClientGridView = ({
  data,
  isLoading = false,
  onViewClick,
  onVisitLogsClick,
  onEditClick,
  onScheduleClick,
  onContactNotesClick,
  onRecordCallClick,
  onSendShiftFormClick,
  onDeleteClick
}: {
  data: Partial<ClientDTO>[];
  isLoading?: boolean;
  onViewClick?: (id: string) => void;
  onVisitLogsClick?: (id: string, name: string) => void;
  onEditClick?: (id: string) => void;
  onScheduleClick?: (id: string) => void;
  onContactNotesClick?: (id: string, name: string) => void;
  onRecordCallClick?: (id: string, name: string) => void;
  onSendShiftFormClick?: (
    id: string,
    name: string,
    caregiverPatients?: ClientDTO['caregiverPatients']
  ) => void;
  onDeleteClick?: (id: string) => void;
}) => {
  const { t } = useTranslation('clients');

  if (isLoading) {
    return (
      <div className="min-h-[400px] rounded-xl border border-border bg-card p-4 sm:p-5">
        <GridViewSkeleton count={4} columns="grid-cols-1 md:grid-cols-2" />
      </div>
    );
  }

  if (data.length === 0) {
    return (
      <div className="bg-card border border-border rounded-10px p-4 sm:p-5">
        <DataNotFound />
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 gap-4 md:gap-5">
      {data.map((item) => {
        const dspChipItems = mapCaregiverPatientsToChipItems(
          item?.caregiverPatients
        );
        const hasDsps = dspChipItems.length > 0;
        const clientName =
          `${item.firstName ?? ''} ${item.lastName ?? ''}`.trim();
        const isSystemUnityAdmin = isUnityAdminClientName(
          item.firstName,
          item.lastName
        );
        const canMutateClient = !isSystemUnityAdmin;

        return (
          <div
            key={item.id}
            onClick={
              onViewClick && item.id ? () => onViewClick(item.id!) : undefined
            }
            className={clsx(
              'bg-card border border-border rounded-10px p-4 sm:p-5 flex flex-col gap-2.5',
              onViewClick &&
                'cursor-pointer hover:bg-muted/25 transition-colors'
            )}
          >
            <div className="flex items-start justify-between gap-4">
              <div className="flex min-w-0 items-center gap-2 pr-2">
                <h6 className="text-base font-semibold leading-5 text-foreground min-w-0">
                  {item.firstName} {item.lastName}
                </h6>
                {item.carePlanNeedsResubmission && (
                  <Tooltip
                    content={<>{t('tooltips.carePlanResubmit')}</>}
                    placement="top"
                  >
                    <span className="inline-flex shrink-0 text-orange-500">
                      <Icon
                        name="alerttriangle"
                        className="icon-wrapper w-4 h-4"
                      />
                    </span>
                  </Tooltip>
                )}
              </div>
              {(onViewClick ||
                (isSystemUnityAdmin && onVisitLogsClick) ||
                (canMutateClient &&
                  (onEditClick ||
                    onScheduleClick ||
                    onContactNotesClick ||
                    onRecordCallClick ||
                    onSendShiftFormClick ||
                    onDeleteClick))) && (
                <div
                  className="flex items-center gap-2.5 shrink-0"
                  onClick={(e) => e.stopPropagation()}
                  onKeyDown={(e) => e.stopPropagation()}
                >
                  {onViewClick && (
                    <Tooltip
                      content={<>{t('tooltips.viewClient')}</>}
                      placement="top"
                    >
                      <span className="inline-block">
                        <Button
                          variant="none"
                          className="p-1.5! rounded-md border border-blacklight text-muted-foreground bg-transparent hover:bg-primarybtn hover:text-white transition-all duration-300 ease-in-out"
                          onClick={() => item.id && onViewClick(item.id)}
                          icon={
                            <Icon name="eye" className="icon-wrapper w-4 h-4" />
                          }
                        />
                      </span>
                    </Tooltip>
                  )}
                  {isSystemUnityAdmin && onVisitLogsClick ? (
                    <Tooltip
                      content={<>{t('tooltips.viewVisitLogs')}</>}
                      placement="top"
                    >
                      <span className="inline-block">
                        <Button
                          variant="none"
                          className="p-1.5! rounded-md border border-blacklight text-muted-foreground bg-transparent hover:bg-primarybtn hover:text-white transition-all duration-300 ease-in-out"
                          onClick={() =>
                            item.id && onVisitLogsClick(item.id, clientName)
                          }
                          icon={
                            <Icon
                              name="clock"
                              className="icon-wrapper w-4 h-4"
                            />
                          }
                        />
                      </span>
                    </Tooltip>
                  ) : null}
                  {canMutateClient && onSendShiftFormClick ? (
                    <Tooltip
                      content={<>{t('shiftForm.sendTooltip')}</>}
                      placement="top"
                    >
                      <span className="inline-block">
                        <Button
                          variant="none"
                          className="p-1.5! rounded-md border border-blacklight text-muted-foreground bg-transparent hover:bg-primarybtn hover:text-white transition-all duration-300 ease-in-out"
                          onClick={() =>
                            item.id &&
                            onSendShiftFormClick(
                              item.id,
                              clientName,
                              item.caregiverPatients
                            )
                          }
                          icon={
                            <Icon
                              name="bookmark"
                              className="icon-wrapper w-4 h-4"
                            />
                          }
                        />
                      </span>
                    </Tooltip>
                  ) : null}
                  {canMutateClient && onContactNotesClick ? (
                    <Tooltip
                      content={<>{t('contactNotes.previousContactNotes')}</>}
                      placement="top"
                    >
                      <span className="inline-block">
                        <Button
                          variant="none"
                          className="p-1.5! rounded-md border border-blacklight text-muted-foreground bg-transparent hover:bg-primarybtn hover:text-white transition-all duration-300 ease-in-out"
                          onClick={() =>
                            item.id && onContactNotesClick(item.id, clientName)
                          }
                          icon={
                            <Icon
                              name="filetext"
                              className="icon-wrapper w-4 h-4"
                            />
                          }
                        />
                      </span>
                    </Tooltip>
                  ) : null}
                  {canMutateClient && onRecordCallClick ? (
                    <Tooltip
                      content={<>{t('contactNotes.recordNewCall')}</>}
                      placement="top"
                    >
                      <span className="inline-block">
                        <Button
                          variant="none"
                          className="p-1.5! rounded-md border border-blacklight text-muted-foreground bg-transparent hover:bg-primarybtn hover:text-white transition-all duration-300 ease-in-out"
                          onClick={() =>
                            item.id && onRecordCallClick(item.id, clientName)
                          }
                          icon={
                            <Icon
                              name="phone"
                              className="icon-wrapper w-4 h-4"
                            />
                          }
                        />
                      </span>
                    </Tooltip>
                  ) : null}
                  {canMutateClient && onScheduleClick ? (
                    <Tooltip
                      content={<>{t('tooltips.scheduleShifts')}</>}
                      placement="top"
                    >
                      <span className="inline-block">
                        <Button
                          variant="none"
                          className="p-1.5! rounded-md border border-blacklight text-muted-foreground bg-transparent hover:bg-primarybtn hover:text-white transition-all duration-300 ease-in-out"
                          onClick={() => item.id && onScheduleClick(item.id)}
                          icon={
                            <Icon
                              name="calendar"
                              className="icon-wrapper w-4 h-4"
                            />
                          }
                        />
                      </span>
                    </Tooltip>
                  ) : null}
                  {canMutateClient && onEditClick ? (
                    <Tooltip
                      content={<>{t('tooltips.editUser')}</>}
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
                  ) : null}
                  {canMutateClient && onDeleteClick ? (
                    <Tooltip
                      content={<>{t('tooltips.deleteUser')}</>}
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
                  ) : null}
                </div>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-x-1.5 gap-y-2 text-sm">
              <span className="text-muted-foreground shrink-0">
                {t('columns.dsp')}:
              </span>
              {hasDsps ? (
                <Chip items={dspChipItems} limit={2} />
              ) : (
                <span className="text-muted-foreground">-</span>
              )}
            </div>

            <div className="flex items-center gap-2 text-sm">
              <span className="text-muted-foreground shrink-0">
                {t('columns.availableHours')}:
              </span>
              <span className="text-foreground font-medium">
                {item.availableHours === null ||
                item.availableHours === undefined
                  ? '-'
                  : Number(item.availableHours).toFixed(2)}
              </span>
            </div>
          </div>
        );
      })}
    </div>
  );
};

export default ClientGridView;
