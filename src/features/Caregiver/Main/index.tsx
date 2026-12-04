import { useEffect, useRef } from 'react';

import { ROUTES } from '@constant/routesPath';
import { useDspShiftModal } from '@features/Caregiver/shared/DspShiftModalProvider';
import { useDspClockInBusy } from '@features/Caregiver/shared/useDspClockInBusy';
import { useOfflineSync } from '@hooks/useOfflineFormSync';
import Button from '@lib/Common/Button';
import Icon from '@lib/Common/Icon';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';

import DashboardHero from '../Dashboard/components/DashboardHero';
import { getShiftId } from '../MyShift/myShiftHubUtils';

import AnnouncementBanner from './components/AnnouncementBanner';

export const SHIFT_STATUS_ERROR_TEST_ID = 'dsp-shift-status-error';

const Main = () => {
  const { t } = useTranslation('dsp');
  const navigate = useNavigate();
  const { openCreateShift } = useDspShiftModal();
  const { isOnline, triggerSync, isSyncing } = useOfflineSync();
  const {
    activeShift,
    canClockIntoAnotherClient,
    localVisits,
    isClockInBusy: isPrimaryActionBusy,
    isLocationGating,
    isShiftStatusLoading,
    shiftStatusError,
    retryShiftStatus
  } = useDspClockInBusy();
  const didHydrateFromServer = useRef(false);

  const activeShiftId = activeShift ? getShiftId(activeShift) : null;

  useEffect(() => {
    if (!isOnline || isSyncing || didHydrateFromServer.current) return;
    if (activeShift) {
      didHydrateFromServer.current = true;
      return;
    }
    if (localVisits.length === 0 || !activeShift) {
      didHydrateFromServer.current = true;
      triggerSync();
    }
  }, [isOnline, isSyncing, localVisits.length, activeShift, triggerSync]);

  const goToCurrentShift = () => {
    if (!activeShiftId) {
      navigate(ROUTES.DSP_CURRENT_SHIFT.path);
      return;
    }
    navigate(
      `${ROUTES.DSP_CURRENT_SHIFT.path}?visitId=${encodeURIComponent(activeShiftId)}`
    );
  };

  const handlePrimaryAction = () => {
    if (isPrimaryActionBusy) return;
    if (activeShift) {
      goToCurrentShift();
      return;
    }
    void openCreateShift();
  };

  const primaryActionTitle = activeShift
    ? t('main.continueCurrentShift')
    : isLocationGating
      ? t('main.clockInLocating')
      : isShiftStatusLoading
        ? t('newShift.loadingShift', { defaultValue: 'Loading shift' })
        : t('myShift.clockIn');

  return (
    <div className="flex w-full min-w-0 max-w-full flex-col gap-4 pb-[14px] lg:gap-5">
      <section className="flex w-full min-w-0 max-w-full flex-col gap-4 rounded-[16px] border border-dsp-hub-panel-border bg-dsp-hub-shell p-4 text-card-foreground sm:gap-5 sm:p-5">
        <DashboardHero showClockInChip={false} />

        <div className="flex w-full flex-wrap justify-start gap-3">
          <Button
            type="button"
            variant="none"
            title={primaryActionTitle}
            onClick={handlePrimaryAction}
            isLoading={isPrimaryActionBusy}
            isDisabled={isPrimaryActionBusy}
            icon={<Icon name="nextarrow" className="icon-wrapper h-4 w-4" />}
            parentClassName="w-full self-stretch md:w-auto md:self-start"
            className="h-[52px] min-h-[52px] w-full cursor-pointer rounded-xl bg-dsp-cta px-5 text-sm font-semibold text-on-brand hover:bg-dsp-cta/90 md:w-auto md:min-w-[200px]"
          />
          {activeShift && canClockIntoAnotherClient && (
            <Button
              type="button"
              variant="outline"
              title={t('currentShift.clockInAnotherClient', {
                defaultValue: 'Clock in to another client'
              })}
              isDisabled={isPrimaryActionBusy}
              onClick={() => void openCreateShift()}
              className="h-[52px] rounded-xl px-5 text-sm font-semibold"
            />
          )}
        </div>

        {shiftStatusError && !activeShift ? (
          <div
            role="status"
            data-testid={SHIFT_STATUS_ERROR_TEST_ID}
            className="flex w-full flex-wrap items-center gap-3 rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-900 dark:border-amber-500/50 dark:bg-amber-950/40 dark:text-amber-100"
          >
            <span className="min-w-0 flex-1">
              {t('main.shiftStatusError', {
                defaultValue:
                  'We could not check your shift status. You can still clock in.'
              })}
            </span>
            <button
              type="button"
              onClick={() => retryShiftStatus?.()}
              className="cursor-pointer rounded-md border border-amber-400 bg-white px-3 py-1.5 text-xs font-semibold text-amber-900 hover:bg-amber-100 dark:bg-transparent dark:text-amber-100"
            >
              {t('main.shiftStatusRetry', { defaultValue: 'Retry' })}
            </button>
          </div>
        ) : null}

        <AnnouncementBanner embedded />
      </section>
    </div>
  );
};

export default Main;
