import NotificationWhitelistReminderBanner from '@components/NotificationWhitelistReminderBanner';
import ActionCenter from '@features/admin/ActionCenter';

const ActionCenterPage = () => {
  return (
    <div className="flex w-full flex-col gap-4">
      <NotificationWhitelistReminderBanner />
      <ActionCenter />
    </div>
  );
};

export default ActionCenterPage;
