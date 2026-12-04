import { useGetDashboardStats } from '@api/dashboard';
import { ROUTES } from '@constant/routesPath';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';

import StatCard from '../StatCard';

const StatsOverviewWidget = () => {
  const navigate = useNavigate();
  const { t } = useTranslation('dashboard');
  const { data: stats } = useGetDashboardStats();

  const {
    activeDSPs = 0,
    activeClients = 0,
    activeCareCoordinators = 0,
    totalDSPs = 0,
    totalClients = 0,
    totalCareCoordinators = 0
  } = stats ?? {};

  const goToShiftsInProgress = () => {
    navigate(ROUTES.ADMIN_VISITS.path, {
      state: { initialTab: 'IN_PROGRESS' }
    });
  };

  return (
    <div className="grid min-w-0 grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 lg:gap-6">
      <StatCard
        icon="patientdouble"
        label={t('activeDsps')}
        count={activeDSPs}
        subtitle={t('activeDspsSubtitle')}
        iconBgClass="bg-primary"
        subtitleClass="text-muted-foreground"
        overallLabel={t('totalDsps')}
        overallCount={totalDSPs}
        onClick={goToShiftsInProgress}
        onOverallClick={() => navigate(ROUTES.ADMIN_CAREGIVER_MANAGEMENT.path)}
      />
      <StatCard
        icon="patientdouble"
        label={t('activeClients')}
        count={activeClients}
        subtitle={t('activeClientsSubtitle')}
        iconBgClass="bg-primary"
        subtitleClass="text-muted-foreground"
        overallLabel={t('totalClients')}
        overallCount={totalClients}
        onClick={goToShiftsInProgress}
        onOverallClick={() => navigate(ROUTES.ADMIN_CLIENT_MANAGEMENT.path)}
      />
      <StatCard
        icon="patientdouble"
        label={t('activeCoordinators')}
        count={activeCareCoordinators}
        subtitle={t('activeCoordinatorsSubtitle')}
        iconBgClass="bg-accent"
        subtitleClass="text-muted-foreground"
        overallLabel={t('totalCoordinators')}
        overallCount={totalCareCoordinators}
        onClick={() => navigate(ROUTES.ADMIN_CARE_COORDINATORS.path)}
      />
    </div>
  );
};

export default StatsOverviewWidget;
