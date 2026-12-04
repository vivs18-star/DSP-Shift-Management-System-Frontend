import { useEffect, useState } from 'react';

import { useGetOrganizationSettings } from '@api/organization';
import { SHIFT_STATUS } from '@constant/index';
import {
  getShiftDisplayStatus,
  shiftStatusLabelFor
} from '@features/Caregiver/HomeVisits/utils/shiftDisplayUtils';
import { useDspShiftModal } from '@features/Caregiver/shared/DspShiftModalProvider';
import {
  isCompletedShiftLocked,
  type CompletedShiftsLockSettings
} from '@helper/completedShiftLock';
import Icon from '@lib/Common/Icon';
import clsx from 'clsx';
import { useTranslation } from 'react-i18next';

import { getSystemSetting } from '@/db';
import { formatDateTime12Hour } from '@/helper/dateUtils';
import { getServiceTypeLabel } from '@/i18n/serviceTypeLabels';

export interface AppointmentCardProps {
  id?: string | number;
  clientName?: string;
  address?: string;
  startedAt: string;
  endedAt: string;
  scheduledStartAt?: string;
  scheduledEndAt?: string;
  serviceType: string | null;
  synced: number;
  draft: boolean;
  /** Backend / local shift status (RUNNING, DRAFT, COMPLETED, …) */
  status?: keyof typeof SHIFT_STATUS | string;
  documentationStatus?: 'COMPLETE' | 'INCOMPLETE';
  hasTimeOverlap?: boolean;
  hasPendingTimeAdjustment?: boolean;
  submittedAt?: string;
  tempId?: string | number;
  adminCard?: boolean;
}

const statusBadgeClass = (status?: string, draft?: boolean): string => {
  const s = status || (draft ? SHIFT_STATUS.DRAFT : SHIFT_STATUS.COMPLETED);
  switch (s) {
    case SHIFT_STATUS.COMPLETED:
      return 'bg-green-100 text-green-800 dark:bg-green-900/40 dark:text-green-300';
    case SHIFT_STATUS.PENDING_CLOCKIN:
      return 'bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-300';
    case SHIFT_STATUS.RUNNING:
    case SHIFT_STATUS.APPROVED:
      return 'bg-blue-100 text-blue-800 dark:text-blue-300';
    case SHIFT_STATUS.DRAFT:
      return 'bg-muted text-foreground';
    case SHIFT_STATUS.CANCELLED:
      return 'bg-red-100 text-red-800 dark:text-red-400 dark:bg-red-900/40 dark:text-red-400';
    default:
      return 'bg-muted text-foreground';
  }
};

export default function AppointmentCard(data: AppointmentCardProps) {
  const { t } = useTranslation('dsp');
  const { t: tCommon } = useTranslation('common');
  const { openShift } = useDspShiftModal();
  const { data: onlineLockSettings } = useGetOrganizationSettings();
  const [lockSettings, setLockSettings] =
    useState<CompletedShiftsLockSettings | null>(null);

  useEffect(() => {
    if (onlineLockSettings) {
      setLockSettings(onlineLockSettings);
      return;
    }
    if (!navigator.onLine) {
      void (async () => {
        const completedShiftsLockValue = (await getSystemSetting(
          'completedShiftsLockValue'
        )) as number | null;
        const completedShiftsLockUnit = (await getSystemSetting(
          'completedShiftsLockUnit'
        )) as CompletedShiftsLockSettings['completedShiftsLockUnit'];
        setLockSettings({
          completedShiftsLockValue,
          completedShiftsLockUnit
        });
      })();
    }
  }, [onlineLockSettings]);

  const isShiftLocked =
    data.status === SHIFT_STATUS.COMPLETED &&
    isCompletedShiftLocked(
      data.submittedAt ?? data.endedAt,
      lockSettings ?? onlineLockSettings
    );

  const displayStatus = getShiftDisplayStatus(data);
  const statusLabel = shiftStatusLabelFor(displayStatus, t);
  const displayStart = data.scheduledStartAt || data.startedAt;
  const displayEnd = data.scheduledEndAt || data.endedAt;
  const startDateTime = displayStart ? formatDateTime12Hour(displayStart) : '';
  const endDateTime = displayEnd ? formatDateTime12Hour(displayEnd) : '';
  const startLabel = t('shifts.appointmentCard.start');
  const endLabel = t('shifts.appointmentCard.end');

  const readOnly =
    data.status === SHIFT_STATUS.CANCELLED ||
    data.status === SHIFT_STATUS.IN_REVIEW ||
    data.status === SHIFT_STATUS.APPROVED ||
    isShiftLocked;

  return (
    <div
      key={data?.id}
      onClick={() => {
        if (data.adminCard) {
          const id = String(data.id ?? data.tempId ?? '');
          if (id) {
            openShift({
              id,
              status: data.status,
              adminCard: true,
              submittedAt: data.submittedAt,
              endedAt: data.endedAt
            });
          }
          return;
        }
        openShift(data);
      }}
      className="border border-border rounded-lg p-4 hover:shadow-md transition-shadow cursor-pointer"
    >
      {/* Top row: client name | status badge + action icon */}
      <div className="flex items-start justify-between mb-3">
        <div>
          <h4 className="font-semibold text-foreground">
            {data.clientName || '—'}
          </h4>
        </div>
        <div className="flex items-center gap-2">
          <span
            className={clsx(
              'px-3 py-1 rounded-full text-xs font-medium',
              statusBadgeClass(displayStatus, data.draft)
            )}
          >
            {statusLabel}
          </span>
          {data.documentationStatus === 'INCOMPLETE' && (
            <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-orange-100 text-orange-700 dark:bg-orange-900/30 dark:text-orange-300">
              {t('shifts.appointmentCard.carePlanIncomplete')}
            </span>
          )}
          {data.hasTimeOverlap && (
            <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-300">
              {t('shifts.appointmentCard.overlapping')}
            </span>
          )}
          {data.hasPendingTimeAdjustment && (
            <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-purple-100 text-purple-700 dark:bg-purple-900/30 dark:text-purple-300">
              {t('shifts.appointmentCard.pendingTimeAdjustments')}
            </span>
          )}
          {!data.adminCard && (
            <Icon
              name={data.synced === 1 ? 'cloudsuccess' : 'cloudcross'}
              className={clsx(
                'w-4 h-4',
                data.synced === 1 ? 'text-green-600' : 'text-muted-foreground'
              )}
            />
          )}
          {!data.adminCard && (
            <Icon
              name={readOnly ? 'passwordvisible' : 'edit'}
              className="w-4 h-4 text-primary hover:text-primary/80"
            />
          )}
        </div>
      </div>

      {/* Start / end date-time row */}
      {(startDateTime || endDateTime) && (
        <div className="grid grid-cols-1 gap-2 mb-3 sm:grid-cols-2 sm:gap-4">
          {startDateTime && (
            <div className="text-sm">
              <span className="text-muted-foreground">{startLabel}</span>
              <span className="font-medium text-foreground">
                {startDateTime}
              </span>
            </div>
          )}
          {endDateTime && (
            <div className="text-sm">
              <span className="text-muted-foreground">{endLabel}</span>
              <span className="font-medium text-foreground">{endDateTime}</span>
            </div>
          )}
        </div>
      )}

      {/* Service type + address */}
      {(data.serviceType || data.address) && (
        <p className="text-sm text-muted-foreground line-clamp-2">
          {getServiceTypeLabel(data.serviceType, tCommon) ?? ''}
          {data.serviceType && data.address ? ' · ' : ''}
          {data.address || ''}
        </p>
      )}
    </div>
  );
}
