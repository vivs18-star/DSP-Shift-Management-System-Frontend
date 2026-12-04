import { useEffect, useMemo, useState } from 'react';

import {
  useCancelMultipleShiftOccurrences,
  useCancelShiftOccurrence
} from '@api/shiftSchedule';
import { USER_ROLE, effectiveAdminPortalRoleSlug } from '@api/types/user.dto';
import Button from '@lib/Common/Button';
import CheckboxField from '@lib/Common/CheckBox';
import ConfirmationModal from '@lib/Common/ConfirmationModal';
import Modal from '@lib/Common/Modal';
import Tooltip from '@lib/Common/Tooltip';
import { currentUser } from '@redux/ducks/user';
import { useAppSelector } from '@redux/hooks';
import { format } from 'date-fns';
import { useTranslation } from 'react-i18next';

import { handleAxiosError, showToast } from '@/helper';

import { isPastDate } from '../utils/dateHelpers';

import ShiftEventCard from './ShiftEventCard';

import type { SchedulingScopeMode } from '../types';
import type { CalendarEventDTO } from '@api/types/shiftSchedule.dto';

type Props = {
  open: boolean;
  date: Date | null;
  shifts: CalendarEventDTO[];
  displayMode: SchedulingScopeMode;
  onClose: () => void;
  onSelectEvent: (event: CalendarEventDTO) => void;
  onCancelled?: () => void;
};

export default function DailyShiftsModal({
  open,
  date,
  shifts,
  displayMode,
  onClose,
  onSelectEvent,
  onCancelled
}: Props) {
  const { t } = useTranslation('shiftScheduling');
  const authUser = useAppSelector(currentUser);
  const roleSlug = authUser.role?.slug
    ? effectiveAdminPortalRoleSlug(authUser.role.slug)
    : '';
  const isAdminOrSuperAdmin =
    roleSlug === USER_ROLE.ADMIN || roleSlug === USER_ROLE.SUPERADMIN;

  const singleCancelMutation = useCancelShiftOccurrence();
  const multiCancelMutation = useCancelMultipleShiftOccurrences();
  const isCancelling =
    singleCancelMutation.isPending || multiCancelMutation.isPending;

  const [selectedShiftIds, setSelectedShiftIds] = useState<string[]>([]);
  const [confirmCancelOpen, setConfirmCancelOpen] = useState(false);

  const cancellableShiftIds = useMemo(
    () =>
      shifts
        .filter(
          (event) =>
            Boolean(event.scheduleId) &&
            !isPastDate(new Date(`${event.occurrenceDate}T12:00:00`)) &&
            isAdminOrSuperAdmin
        )
        .map((event) => event.id),
    [isAdminOrSuperAdmin, shifts]
  );

  const selectedCancellableShiftCount = selectedShiftIds.filter((id) =>
    cancellableShiftIds.includes(id)
  ).length;
  const isAllSelected =
    cancellableShiftIds.length > 0 &&
    selectedCancellableShiftCount === cancellableShiftIds.length;

  useEffect(() => {
    if (!open) {
      setSelectedShiftIds([]);
      setConfirmCancelOpen(false);
    }
  }, [open]);

  useEffect(() => {
    setSelectedShiftIds((current) =>
      current.filter((id) => shifts.some((shift) => shift.id === id))
    );
  }, [shifts]);

  if (!date) return null;

  const toggleShiftSelection = (shiftId: string, checked: boolean) => {
    setSelectedShiftIds((current) => {
      if (checked) {
        return current.includes(shiftId) ? current : [...current, shiftId];
      }
      return current.filter((id) => id !== shiftId);
    });
  };

  const toggleSelectAll = (checked: boolean) => {
    if (checked) {
      setSelectedShiftIds(cancellableShiftIds);
      return;
    }
    setSelectedShiftIds([]);
  };

  const handleConfirmCancel = async () => {
    const selectedShifts = shifts.filter(
      (shift) =>
        selectedShiftIds.includes(shift.id) &&
        Boolean(shift.scheduleId) &&
        cancellableShiftIds.includes(shift.id)
    );
    if (!selectedShifts.length) return;

    try {
      if (selectedShifts.length === 1) {
        const shift = selectedShifts[0];
        await singleCancelMutation.mutateAsync({
          scheduleId: shift.scheduleId,
          occurrenceDate: shift.occurrenceDate
        });
      } else {
        await multiCancelMutation.mutateAsync(
          selectedShifts.map((shift) => ({
            scheduleId: shift.scheduleId,
            occurrenceDate: shift.occurrenceDate
          }))
        );
      }

      showToast(
        selectedShifts.length === 1
          ? t('toast.shiftCancelled')
          : t('toast.shiftsCancelled', { count: selectedShifts.length }),
        'SUCCESS'
      );
      setConfirmCancelOpen(false);
      setSelectedShiftIds([]);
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
        title={t('modals.dailyShifts.title', {
          date: format(date, 'EEEE, MMM d, yyyy')
        })}
        width="md"
        footer={
          selectedCancellableShiftCount > 0 ? (
            <div className="flex items-center justify-end gap-2">
              <Button
                type="button"
                variant="outline"
                title={t('modals.dailyShifts.cancel')}
                onClick={() => setConfirmCancelOpen(true)}
                isDisabled={isCancelling}
                className="border-destructive/40 text-destructive hover:bg-destructive/10"
              />
            </div>
          ) : undefined
        }
      >
        <div className="flex flex-col gap-3">
          <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
            {t('modals.dailyShifts.selectHint')}
          </p>
          {cancellableShiftIds.length > 0 ? (
            <div className="px-1 py-1">
              <CheckboxField
                id="select-all-scheduled-shifts"
                label={t('modals.dailyShifts.selectAll')}
                isChecked={isAllSelected}
                onChange={(event) => toggleSelectAll(event.target.checked)}
                labelClass="text-sm font-medium text-foreground"
              />
            </div>
          ) : null}
          <div className="max-h-96 overflow-y-auto space-y-2 pr-1">
            {shifts.map((event) => {
              const isPastShift = isPastDate(
                new Date(`${event.occurrenceDate}T12:00:00`)
              );
              const canCancel =
                cancellableShiftIds.includes(event.id) &&
                Boolean(event.scheduleId);
              const showPastCancelTooltip =
                isPastShift && isAdminOrSuperAdmin && Boolean(event.scheduleId);

              const checkbox = (
                <CheckboxField
                  id={`scheduled-shift-${event.id}`}
                  isChecked={selectedShiftIds.includes(event.id)}
                  isDisabled={!canCancel}
                  onChange={(inputEvent) =>
                    toggleShiftSelection(event.id, inputEvent.target.checked)
                  }
                />
              );

              return (
                <div key={event.id} className="flex items-center gap-2 p-1">
                  {showPastCancelTooltip ? (
                    <Tooltip
                      placement="top"
                      content={<span>{t('pastShift.cancelTooltip')}</span>}
                    >
                      <span className="inline-flex shrink-0">{checkbox}</span>
                    </Tooltip>
                  ) : (
                    checkbox
                  )}
                  <div className="min-w-0 flex-1">
                    <ShiftEventCard
                      event={event}
                      displayMode={displayMode}
                      showDate={false}
                      onClick={() => {
                        onSelectEvent(event);
                        onClose();
                      }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </Modal>

      <ConfirmationModal
        isOpen={confirmCancelOpen}
        onClose={() => setConfirmCancelOpen(false)}
        onConfirm={() => void handleConfirmCancel()}
        title={t('modals.cancelConfirm.title')}
        description={
          selectedCancellableShiftCount > 1
            ? t('modals.cancelConfirm.descriptionMultiple', {
                count: selectedCancellableShiftCount
              })
            : t('modals.cancelConfirm.description')
        }
        confirmButtonText={t('modals.cancelConfirm.confirm')}
        cancelButtonText={t('modals.cancelConfirm.keep')}
        confirmButtonVariant="danger"
        isLoading={isCancelling}
        parentClassName="z-[110]"
      />
    </>
  );
}
