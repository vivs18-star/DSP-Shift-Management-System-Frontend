import { useFetchUserVisitStatistics } from '@api/newShift';
import { useResponsiveLayout } from '@hooks/useResponsiveLayout';
import clsx from 'clsx';


import ActiveShiftPanel from './components/ActiveShiftPanel';
import DashboardBottomRow from './components/DashboardBottomRow';
import DashboardHero from './components/DashboardHero';
import DspMyActionsAlerts from './components/DspMyActionsAlerts';
import DspStatGrid from './components/DspStatGrid';
import ShiftHandoverWidget from './components/ShiftHandoverWidget';
import TrainingWidget from './components/TrainingWidget';
import { dspDashboardTokens } from './utils/dashboardTokens';

import type { DashboardStatisticsDTO } from '@api/types/visits.dto';

const CaregiverDashboard = () => {
  const { data: visitStatisticsData } = useFetchUserVisitStatistics();
  const visitStatistics = visitStatisticsData as
    | Pick<DashboardStatisticsDTO, 'today' | 'thisWeek' | 'thisMonth'>
    | undefined;
  const {
    today: visitsToday = 0,
    thisWeek: visitsThisWeek = 0,
    thisMonth: visitsCompleted = 0
  } = visitStatistics ?? {};

  const { isPhoneLayout } = useResponsiveLayout();

  return (
    <div
      className={clsx(
        "dsp-dashboard flex flex-col [&_a]:cursor-pointer [&_button:not(:disabled)]:cursor-pointer [&_[role='button']:not([aria-disabled='true'])]:cursor-pointer",
        isPhoneLayout
          ? dspDashboardTokens.sectionGapMobile
          : dspDashboardTokens.sectionGapDesktop
      )}
    >
      <DashboardHero />

      {!isPhoneLayout && (
        <>
          <TrainingWidget />
          <ShiftHandoverWidget />
        </>
      )}

      <div
        className={clsx(
          'grid grid-cols-1',
          !isPhoneLayout && 'lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]',
          !isPhoneLayout
            ? dspDashboardTokens.sectionGapDesktop
            : dspDashboardTokens.sectionGapMobile
        )}
      >
        <DspStatGrid
          visitsToday={visitsToday}
          visitsThisWeek={visitsThisWeek}
          visitsCompleted={visitsCompleted}
        />
        {!isPhoneLayout && <ActiveShiftPanel />}
      </div>

      {isPhoneLayout && (
        <>
          <ShiftHandoverWidget />
          <ActiveShiftPanel />
        </>
      )}

      <DashboardBottomRow />

      <DspMyActionsAlerts />
    </div>
  );
};

export default CaregiverDashboard;
