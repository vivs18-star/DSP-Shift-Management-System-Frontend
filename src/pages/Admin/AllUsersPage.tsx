import NotificationWhitelistReminderBanner from '@components/NotificationWhitelistReminderBanner';
import AllUsersFeature from '@features/admin/AllUsers';

const AllUsersPage = () => {
  return (
    <div className="flex flex-col gap-6 bg-headerbg p-6 rounded-20px min-h-[calc(100vh-100px)]">
      <NotificationWhitelistReminderBanner />
      <AllUsersFeature />
    </div>
  );
};

export default AllUsersPage;
