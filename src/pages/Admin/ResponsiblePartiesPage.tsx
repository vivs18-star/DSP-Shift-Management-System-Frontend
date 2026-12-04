import { USER_ROLE } from '@api/types/user.dto';
import NotificationWhitelistReminderBanner from '@components/NotificationWhitelistReminderBanner';
import AllUsersFeature from '@features/admin/AllUsers';

const ResponsiblePartiesPage = () => {
  return (
    <div className="flex flex-col gap-6 bg-headerbg p-6 rounded-20px min-h-[calc(100vh-100px)]">
      <NotificationWhitelistReminderBanner />
      <AllUsersFeature lockedRole={USER_ROLE.RESPONSIBLE_PARTY} />
    </div>
  );
};

export default ResponsiblePartiesPage;
