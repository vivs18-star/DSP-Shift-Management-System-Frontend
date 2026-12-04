import NotificationWhitelistReminderBanner from '@components/NotificationWhitelistReminderBanner';
import ClientManagement from '@features/admin/Clients';

const ClientManagementPage = ({
  isDashboard = false
}: {
  isDashboard?: boolean;
}) => {
  return (
    <div className="flex h-full min-h-0 flex-1 flex-col gap-5">
      <NotificationWhitelistReminderBanner />
      <ClientManagement isDashboard={isDashboard} />
    </div>
  );
};

export default ClientManagementPage;
