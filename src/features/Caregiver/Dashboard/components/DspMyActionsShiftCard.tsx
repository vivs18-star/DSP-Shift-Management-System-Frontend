import { useMemo, useState } from 'react';

import { useLocalVisits } from '@api/newShift';
import { useDspShiftModal } from '@features/Caregiver/shared/DspShiftModalProvider';
import { resolveShiftImagePath } from '@helper/shiftImage';
import { useOfflineSync } from '@hooks/useOfflineFormSync';
import Icon from '@lib/Common/Icon';
import Image from '@lib/Common/Image';
import { DashboardActionCardSkeleton } from '@lib/Common/Skeleton';
import clsx from 'clsx';
import { useTranslation } from 'react-i18next';

import { formatDate, formatTime12Hour } from '@/helper/dateUtils';
import { getServiceTypeLabel } from '@/i18n/serviceTypeLabels';

import {
  getFirstTodayVisitForTab,
  getVisitTimelineStatus,
  getVisitAddress,
  getVisitClientPhone,
  type VisitTimelineStatus
} from '../utils/clientShiftLookup';
import { dspDashboardTokens } from '../utils/dashboardTokens';
import {
  getVisitClientName,
  getVisitScheduledEnd,
  getVisitScheduledStart
} from '../utils/visitDisplay';

import DashboardCard from './DashboardCard';
import DspPrimaryButton from './DspPrimaryButton';

const TAB_UPCOMING = 'upcoming';
const TAB_PENDING = 'pending';
const TAB_COMPLETED = 'completed';

const TAB_IDS: VisitTimelineStatus[] = [
  TAB_UPCOMING,
  TAB_PENDING,
  TAB_COMPLETED
];

const DspMyActionsShiftCard = () => {
  const { t } = useTranslation('dsp');
  const { t: tCommon } = useTranslation('common');
  const { openShift } = useDspShiftModal();
  const { isSyncing } = useOfflineSync();
  const { data: visits = [], isLoading } = useLocalVisits();
  const [activeTab, setActiveTab] = useState<VisitTimelineStatus>(TAB_UPCOMING);

  const tabs = useMemo(
    () =>
      TAB_IDS.map((id) => ({
        id,
        label: t(`dashboard.timeline.${id}`)
      })),
    [t]
  );

  const visit = useMemo(
    () => getFirstTodayVisitForTab(visits, activeTab),
    [visits, activeTab]
  );

  const isContentLoading = isLoading || isSyncing;
  const clientName = visit ? getVisitClientName(visit) : '';
  const nameParts = clientName.trim().split(/\s+/);
  const firstName = nameParts[0] ?? '';
  const lastName = nameParts.slice(1).join(' ');
  const address = visit ? getVisitAddress(visit) : '';
  const phone = visit ? getVisitClientPhone(visit) : '';
  const start = visit ? getVisitScheduledStart(visit) : null;
  const end = visit ? getVisitScheduledEnd(visit) : null;
  const statusLabel = visit
    ? t(`dashboard.timeline.${getVisitTimelineStatus(visit)}`)
    : '';
  const notes =
    visit && typeof visit.notes === 'string' && visit.notes.trim()
      ? visit.notes.trim()
      : t('dashboard.noTaskNotes');

  const openDirections = () => {
    if (!address) return;
    const query = encodeURIComponent(address);
    window.open(
      `https://www.google.com/maps/search/?api=1&query=${query}`,
      '_blank',
      'noopener,noreferrer'
    );
  };

  const primaryCtaLabel =
    activeTab === TAB_COMPLETED
      ? t('dashboard.viewVisit')
      : t('dashboard.startVisit');

  const activeTabLabel = tabs.find((tab) => tab.id === activeTab)?.label ?? '';

  return (
    <DashboardCard padding="sm">
      <h3 className="text-base font-semibold text-foreground mb-4">
        {t('dashboard.myActions')}
      </h3>

      <div className="flex w-full border-b border-border mb-4">
        {tabs.map((tab) => {
          const isActive = tab.id === activeTab;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={clsx(
                'relative flex-1 cursor-pointer pb-2 text-xs font-medium transition-colors',
                isActive
                  ? 'text-foreground'
                  : 'text-muted-foreground hover:text-foreground'
              )}
            >
              {tab.label}
              {isActive && (
                <span className="absolute bottom-0 left-0 right-0 h-0.5 bg-dsp-link" />
              )}
            </button>
          );
        })}
      </div>

      {isContentLoading ? (
        <DashboardActionCardSkeleton />
      ) : visit ? (
        <div className="flex flex-col gap-4">
          <div className="flex items-center justify-between gap-2 text-xs">
            <p className="font-medium capitalize text-dsp-link">
              {start ? formatTime12Hour(start) : '—'}
              {end ? ` - ${formatTime12Hour(end)}` : ''}
            </p>
            <p className="text-foreground shrink-0">
              {start ? formatDate(start) : '—'}
            </p>
          </div>

          <div className="flex items-start gap-3">
            <Image
              imgPath={resolveShiftImagePath(visit.image)}
              firstName={firstName}
              lastName={lastName}
              className={clsx(
                'overflow-hidden rounded-full shrink-0',
                dspDashboardTokens.avatarLg
              )}
              initialClassName={dspDashboardTokens.avatarInitialLg}
            />
            <div className="min-w-0 flex-1">
              <p className="text-xs font-semibold text-foreground capitalize">
                {clientName || t('dashboard.unknownClient')}
              </p>
              {address ? (
                <p className="mt-1 text-[10px] text-muted-foreground line-clamp-2">
                  {address}
                </p>
              ) : null}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <button
              type="button"
              disabled={!phone}
              onClick={() => {
                if (phone) window.location.href = `tel:${phone}`;
              }}
              className="flex h-8 cursor-pointer items-center justify-center gap-1 rounded border border-border bg-muted/20 px-2 text-[10px] text-foreground transition-colors hover:bg-muted/40 disabled:cursor-not-allowed disabled:opacity-50"
            >
              <Icon name="phone" className="icon-wrapper h-4 w-4" />
              {t('dashboard.call')}
            </button>
            <button
              type="button"
              disabled={!address}
              onClick={openDirections}
              className="flex h-8 cursor-pointer items-center justify-center gap-1 rounded border border-border bg-muted/20 px-2 text-[10px] text-foreground transition-colors hover:bg-muted/40 disabled:cursor-not-allowed disabled:opacity-50"
            >
              <Icon name="location" className="icon-wrapper h-4 w-4" />
              {t('dashboard.directions')}
            </button>
          </div>

          <div className="border-t border-border pt-4 space-y-3">
            <div>
              <p className="text-xs font-medium text-foreground">
                {t('dashboard.visitType')}
              </p>
              <p className="mt-0.5 text-xs text-muted-foreground">
                {getServiceTypeLabel(visit.serviceType, tCommon) ?? '—'}
              </p>
            </div>
            <div>
              <p className="text-xs font-medium text-foreground">
                {t('dashboard.taskNotes')}
              </p>
              <p className="mt-0.5 text-xs text-muted-foreground line-clamp-3">
                {notes}
              </p>
            </div>
            <div>
              <p className="text-xs font-medium text-foreground">
                {t('dashboard.status')}
              </p>
              <p className="mt-0.5 text-xs font-medium text-dsp-link">
                {statusLabel}
              </p>
            </div>
          </div>

          <div className="flex justify-center pt-1">
            <DspPrimaryButton
              className="h-[35px] min-w-[180px] px-4 text-xs"
              onClick={() => openShift(visit)}
            >
              {primaryCtaLabel}
            </DspPrimaryButton>
          </div>
        </div>
      ) : (
        <p className="text-sm text-muted-foreground py-4 text-center">
          {t('dashboard.noShiftsForTab', { tab: activeTabLabel })}
        </p>
      )}
    </DashboardCard>
  );
};

export default DspMyActionsShiftCard;
