import NotificationWhitelistReminderBanner from '@components/NotificationWhitelistReminderBanner';
import CareCoordinators from '@features/admin/CareCoordinators';

const CareCoordinatorsPage = ({
  isDashboard = false
}: {
  isDashboard?: boolean;
}) => {
  return (
    <div className="flex flex-col gap-5">
      <NotificationWhitelistReminderBanner />
      <CareCoordinators isDashboard={isDashboard} />
    </div>
  );
};

export default CareCoordinatorsPage;
