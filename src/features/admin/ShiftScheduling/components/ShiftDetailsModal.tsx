import { useEffect, useState } from 'react';

import {
  useCancelShiftOccurrence,
  useShiftScheduleById
} from '@api/shiftSchedule';
import { USER_ROLE, effectiveAdminPortalRoleSlug } from '@api/types/user.dto';
import Button from '@lib/Common/Button';
import ConfirmationModal from '@lib/Common/ConfirmationModal';
import Modal from '@lib/Common/Modal';
import Tooltip from '@lib/Common/Tooltip';
import { currentUser } from '@redux/ducks/user';
import { useAppSelector } from '@redux/hooks';
import clsx from 'clsx';
import { useTranslation } from 'react-i18next';

import { handleAxiosError, showToast } from '@/helper';

import {
  formatOccurrenceDate,
  formatShiftTimeRange,
  isPastDate
} from '../utils/dateHelpers';
import { shiftSchedulingTokens } from '../utils/shiftSchedulingTokens';

import type { CalendarEventDTO } from '@api/types/shiftSchedule.dto';

type Props = {
  open: boolean;
  event: CalendarEventDTO | null;
  onClose: () => void;
  onCancelled?: () => void;
  onEditShift?: (event: CalendarEventDTO) => void;
};

function DetailRow({
  label,
  value
}: {
  label: string;
  value: React.ReactNode;
}) {
  return (
    <div className="flex flex-col gap-1 sm:flex-row sm:gap-3">
      <dt className="w-32 shrink-0 text-xs font-medium uppercase tracking-wide text-muted-foreground">
        {label}
      </dt>
      <dd className="text-sm text-foreground">{value}</dd>
    </div>
  );
}

export default function ShiftDetailsModal({
  open,
  event,
  onClose,
  onCancelled,
  onEditShift
}: Props) {
  const { t } = useTranslation('shiftScheduling');
  const [confirmCancelOpen, setConfirmCancelOpen] = useState(false);
  const authUser = useAppSelector(currentUser);
  const cancelMutation = useCancelShiftOccurrence();
  const roleSlug = authUser.role?.slug
    ? effectiveAdminPortalRoleSlug(authUser.role.slug)
    : '';
  const isAdminOrSuperAdmin =
    roleSlug === USER_ROLE.ADMIN || roleSlug === USER_ROLE.SUPERADMIN;

  const { data: schedule, isLoading } = useShiftScheduleById(
    event?.scheduleId,
    open && Boolean(event?.scheduleId)
  );

  useEffect(() => {
    if (!open) {
      setConfirmCancelOpen(false);
    }
  }, [open]);

  if (!event) return null;

  const timeRange = formatShiftTimeRange(
    event.start,
    event.end,
    t('common.nextDaySuffix')
  );
  const pastDay = isPastDate(new Date(`${event.occurrenceDate}T12:00:00`));
  const canCancelShift = isAdminOrSuperAdmin && event.scheduleId && !pastDay;
  const canEditShift =
    isAdminOrSuperAdmin && Boolean(event.scheduleId) && !pastDay;
  const showPastCancelHint =
    pastDay && isAdminOrSuperAdmin && Boolean(event.scheduleId);

  const handleConfirmCancel = async () => {
    if (!event.scheduleId) {
      showToast(t('toast.cancelMissingSchedule'), 'ERROR');
      return;
    }

    try {
      await cancelMutation.mutateAsync({
        scheduleId: event.scheduleId,
        occurrenceDate: event.occurrenceDate
      });
      showToast(t('toast.shiftCancelled'), 'SUCCESS');
      setConfirmCancelOpen(false);
      onCancelled?.();
      onClose();
    } catch (error) {
      handleAxiosError(error);
    }
  };

  return (
    <>
      <Modal
        isOpen={open}
        onClose={onClose}
        title={t('modals.shiftDetails.title')}
        width="md"
        footer={
          <div className="flex items-center justify-end gap-2">
            {canEditShift ? (
              <Button
                type="button"
                variant="filled"
                title={t('modals.shiftDetails.editShift')}
                onClick={() => {
                  onEditShift?.(event);
                  onClose();
                }}
              />
            ) : showPastCancelHint ? (
              <Tooltip
                placement="top"
                content={<span>{t('pastShift.editMessage')}</span>}
              >
                <span className="inline-flex">
                  <Button
                    type="button"
                    variant="filled"
                    title={t('modals.shiftDetails.editShift')}
                    isDisabled
                  />
                </span>
              </Tooltip>
            ) : null}
            {canCancelShift ? (
              <Button
                type="button"
                variant="outline"
                title={t('modals.shiftDetails.cancelShift')}
                onClick={() => setConfirmCancelOpen(true)}
                isDisabled={cancelMutation.isPending}
                className="border-destructive/40 text-destructive hover:bg-destructive/10"
              />
            ) : showPastCancelHint ? (
              <Tooltip
                placement="top"
                content={<span>{t('pastShift.cancelTooltip')}</span>}
              >
                <span className="inline-flex">
                  <Button
                    type="button"
                    variant="outline"
                    title={t('modals.shiftDetails.cancelShift')}
                    isDisabled
                    className="border-destructive/40 text-destructive opacity-60"
                  />
                </span>
              </Tooltip>
            ) : null}
          </div>
        }
      >
        <div className="flex flex-col gap-4">
          <div className="flex items-center gap-2">
            <span className={shiftSchedulingTokens.statusBadge}>
              {t('common.scheduled')}
            </span>
            {event.isTwoToOne ? (
              <span className="rounded-full bg-accent/20 px-2 py-0.5 text-xs font-medium text-accent-foreground">
                {t('common.twoToOneCare')}
              </span>
            ) : null}
          </div>

          <dl className="space-y-3 rounded-lg border border-border bg-muted/20 p-4">
            <DetailRow
              label={t('modals.shiftDetails.client')}
              value={event.clientName || t('common.emDash')}
            />
            <DetailRow
              label={t('modals.shiftDetails.date')}
              value={formatOccurrenceDate(event.occurrenceDate)}
            />
            <DetailRow
              label={t('modals.shiftDetails.time')}
              value={timeRange}
            />
            <DetailRow
              label={t('modals.shiftDetails.service')}
              value={
                isLoading
                  ? t('common.loading')
                  : schedule?.serviceType?.trim() || t('common.standardVisit')
              }
            />
            {schedule?.notes ? (
              <DetailRow
                label={t('modals.shiftDetails.notes')}
                value={schedule.notes}
              />
            ) : null}
          </dl>

          <div>
            <p className="mb-2 text-xs font-medium uppercase tracking-wide text-muted-foreground">
              {t('modals.shiftDetails.dspAssignment')}
            </p>
            <ul className="space-y-2">
              {event.slots.map((slot) => (
                <li
                  key={slot.visitId}
                  className={clsx(
                    'flex items-center justify-between rounded-lg border border-border px-3 py-2',
                    shiftSchedulingTokens.slotRow
                  )}
                >
                  <div className="flex items-center gap-2">
                    <span className="flex h-6 w-6 items-center justify-center rounded-full bg-primary/15 text-xs font-semibold text-primary">
                      {slot.slotOrder}
                    </span>
                    <span className="text-sm font-medium text-foreground">
                      {slot.dspName || t('common.unassigned')}
                    </span>
                  </div>
                  <span className="text-xs capitalize text-muted-foreground">
                    {slot.status.replace(/_/g, ' ').toLowerCase()}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </Modal>

      <ConfirmationModal
        isOpen={confirmCancelOpen}
        onClose={() => setConfirmCancelOpen(false)}
        onConfirm={() => void handleConfirmCancel()}
        title={t('modals.cancelConfirm.title')}
        description={t('modals.cancelConfirm.description')}
        confirmButtonText={t('modals.cancelConfirm.confirm')}
        cancelButtonText={t('modals.cancelConfirm.keep')}
        confirmButtonVariant="danger"
        isLoading={cancelMutation.isPending}
        parentClassName="z-[110]"
      />
    </>
  );
}
