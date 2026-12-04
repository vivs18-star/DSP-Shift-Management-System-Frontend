import { SHIFT_STATUS } from '@constant/index';
import { dspShiftListTokens } from '@features/Caregiver/HomeVisits/utils/dspShiftListTokens';
import {
  getShiftClientInitials,
  getShiftListRowSchedule,
  getShiftListStatusLabel,
  getShiftListStatusSubtitle,
  shiftListStatusBadgeClass
} from '@features/Caregiver/HomeVisits/utils/shiftListRowUtils';
import { useDspShiftModal } from '@features/Caregiver/shared/DspShiftModalProvider';
import {
  isCompletedShiftLocked,
  type CompletedShiftsLockSettings
} from '@helper/completedShiftLock';
import Icon from '@lib/Common/Icon';
import clsx from 'clsx';
import { useTranslation } from 'react-i18next';

import { getServiceTypeLabel } from '@/i18n/serviceTypeLabels';

import type { AppointmentCardProps } from '@features/Caregiver/HomeVisits/AppointmentCard';

type DspShiftListRowProps = AppointmentCardProps & {
  lockSettings?: CompletedShiftsLockSettings | null;
};

const DspShiftListRow = (shift: DspShiftListRowProps) => {
  const { t } = useTranslation('dsp');
  const { t: tCommon } = useTranslation('common');
  const { openShift } = useDspShiftModal();
  const { dateLabel, timeRangeLabel, durationLabel } = getShiftListRowSchedule(
    shift,
    t
  );
  const statusLabel = getShiftListStatusLabel(shift, t);
  const statusSubtitle = getShiftListStatusSubtitle(shift, t);
  const serviceLabel = getServiceTypeLabel(shift.serviceType, tCommon);
  const avatarTone =
    (shift.clientName?.charCodeAt(0) ?? 0) % 2 === 0
      ? dspShiftListTokens.avatar
      : dspShiftListTokens.avatarAlt;

  const isShiftLocked =
    shift.status === SHIFT_STATUS.COMPLETED &&
    isCompletedShiftLocked(
      shift.submittedAt ?? shift.endedAt,
      shift.lockSettings
    );
  const isEditable =
    !shift.adminCard &&
    shift.status !== SHIFT_STATUS.CANCELLED &&
    shift.status !== SHIFT_STATUS.IN_REVIEW &&
    shift.status !== SHIFT_STATUS.APPROVED &&
    !isShiftLocked;

  const openDetails = () => {
    if (shift.adminCard) {
      const id = String(shift.id ?? shift.tempId ?? '');
      if (id) {
        openShift({
          id,
          status: shift.status,
          adminCard: true,
          submittedAt: shift.submittedAt,
          endedAt: shift.endedAt
        });
      }
      return;
    }
    openShift(shift);
  };

  return (
    <>
      <article className="rounded-[8px] p-[16px] border border-mediumDarkBorder bg-white lg:hidden dark:bg-base400 dark:border-base200">
        <div className="flex items-start gap-[10px] mb-[15px]">
          <div className="flex w-full items-start gap-2">
            <div className={avatarTone} aria-hidden>
              {getShiftClientInitials(shift.clientName)}
            </div>
            <div className="min-w-0">
              <h4 className="text-[14px] font-semibold text-grey500">
                {shift.clientName || '—'}
              </h4>
              {serviceLabel ? (
                <p className="text-[10px] font-medium text-dsp-link">
                  {serviceLabel}
                </p>
              ) : null}
            </div>
          </div>
          <div className="shrink-0 text-right">
            <div className="flex items-center justify-end gap-1.5">
              <span
                className={clsx(
                  dspShiftListTokens.statusBadge,
                  shiftListStatusBadgeClass(shift)
                )}
              >
                {statusLabel}
              </span>
              {isEditable ? (
                <Icon
                  name="edit"
                  className="w-4 h-4 text-primary shrink-0"
                  aria-hidden
                />
              ) : null}
            </div>
            {statusSubtitle ? (
              <p className={dspShiftListTokens.statusSubtitle}>
                {statusSubtitle}
              </p>
            ) : null}
            {shift.documentationStatus === 'INCOMPLETE' ? (
              <p className="text-[10px] text-grey500 text-orange-700">
                {t('shifts.listRow.carePlanIncomplete')}
              </p>
            ) : null}
            {shift.hasPendingTimeAdjustment ? (
              <p className="text-[10px] text-grey500 text-purple-700">
                {t('shifts.listRow.pendingTimeAdjustment')}
              </p>
            ) : null}
          </div>
        </div>

        <div className="space-y-[10px]">
          <div className="flex items-center gap-2">
            <Icon
              name="calendaroutline"
              strokeWidth="1"
              className="size-[16px] stroke-grey500 relative top-[-1px] shrink-0"
            />
            <p className="text-[12px] text-grey500">{dateLabel}</p>
          </div>
          <div className="flex items-center gap-2">
            <Icon
              name="clock"
              className="size-[16px] stroke-grey500 relative top-[-1px] shrink-0"
            />
            <p className="text-[12px] text-grey500">
              <span className="">{timeRangeLabel} </span>
              {durationLabel ? (
                <span className="">({durationLabel})</span>
              ) : null}
            </p>
          </div>
          <div className="flex items-center gap-2">
            <Icon
              name="mapPin"
              className="size-[16px] stroke-grey500 relative top-[-1px] shrink-0"
            />
            <p className="text-[12px] text-grey500">
              {shift.address || t('calendar.addressUnavailable')}
            </p>
          </div>
        </div>

        <div className="w-full mt-[16px]">
          <button
            type="button"
            onClick={openDetails}
            className="h-[34px] w-full text-[12px] text-grey500 font-medium rounded-[6px] border border-mediumDarkBorder py-[2px] px-[10px] dark:bg-base500 dark:border-base200 dark:hover:bg-base200"
          >
            {t('shifts.listRow.viewDetails')}
          </button>
        </div>
      </article>
      <article className="hidden lg:block">
        <div className="flex">
          <div className="w-[20%] flex items-center gap-[10px] relative before:content-[''] before:absolute before:top-0 before:right-0 before:w-px before:h-full before:bg-mediumDarkBorder dark:before:bg-base200 pr-5 xl:pr-10">
            <div className="flex w-full items-center gap-2">
              <div className={avatarTone} aria-hidden>
                {getShiftClientInitials(shift.clientName)}
              </div>
              <div className="min-w-0">
                <h4 className="text-[14px] leading-[18px] font-semibold text-grey500 truncate">
                  {shift.clientName || '—'}
                </h4>
                {serviceLabel ? (
                  <p className="text-[10px] font-medium text-dsp-link">
                    {serviceLabel}
                  </p>
                ) : null}
              </div>
            </div>
          </div>
          <div className="w-[23%] flex items-center relative before:content-[''] before:absolute before:top-0 before:right-0 before:w-px before:h-full before:bg-mediumDarkBorder dark:before:bg-base200 px-5 xl:px-10">
            <div className="space-y-[7px]">
              <div className="flex items-start gap-2">
                <Icon
                  name="calendaroutline"
                  strokeWidth="1"
                  className="size-[16px] stroke-grey500 relative top-[1px] shrink-0"
                />
                <p className="text-[12px] text-grey500">{dateLabel}</p>
              </div>
              <div className="flex items-start gap-2">
                <Icon
                  name="clock"
                  className="size-[16px] stroke-grey500 relative top-[1px] shrink-0"
                />
                <p className="text-[12px] text-grey500">
                  <span className="">{timeRangeLabel} </span>
                  {durationLabel ? (
                    <span className="">({durationLabel})</span>
                  ) : null}
                </p>
              </div>
            </div>
          </div>

          <div className="w-[26%] inline-flex items-center relative before:content-[''] before:absolute before:top-0 before:right-0 before:w-px before:h-full before:bg-mediumDarkBorder dark:before:bg-base200 px-5 xl:px-10">
            <div className="flex items-start gap-2">
              <Icon
                name="mapPin"
                className="size-[16px] stroke-grey500 relative top-[1px] shrink-0"
              />
              <p className="text-[12px] text-grey500">
                {shift.address || t('calendar.addressUnavailable')}
              </p>
            </div>
          </div>

          <div className="w-[31%] inline-flex items-center justify-between">
            <div className="inline-block text-center w-full pl-5 xl:pl-10">
              <div className="inline-flex items-center justify-center gap-1.5">
                <span
                  className={clsx(
                    dspShiftListTokens.statusBadge,
                    shiftListStatusBadgeClass(shift)
                  )}
                >
                  {statusLabel}
                </span>
                {isEditable ? (
                  <Icon
                    name="edit"
                    className="w-4 h-4 text-primary shrink-0"
                    aria-hidden
                  />
                ) : null}
              </div>
              {statusSubtitle ? (
                <p className={dspShiftListTokens.statusSubtitle}>
                  {statusSubtitle}
                </p>
              ) : null}
              {shift.documentationStatus === 'INCOMPLETE' ? (
                <p className="text-[10px] text-grey500 text-orange-700">
                  {t('shifts.listRow.carePlanIncomplete')}
                </p>
              ) : null}
              {shift.hasPendingTimeAdjustment ? (
                <p className="text-[10px] text-grey500 text-purple-700">
                  {t('shifts.listRow.pendingTimeAdjustment')}
                </p>
              ) : null}
            </div>
            <div className="inline-block shrink-0 pl-5 xl:pl-10">
              <button
                type="button"
                onClick={openDetails}
                className="h-[34px] w-[120px] cursor-pointer text-[12px] text-grey500 font-medium rounded-[6px] border border-mediumDarkBorder py-[2px] px-[10px] dark:bg-base500 dark:border-base200"
              >
                {t('shifts.listRow.viewDetails')}
              </button>
            </div>
          </div>
        </div>
      </article>
    </>
  );
};

export default DspShiftListRow;
