import NotificationWhitelistReminderBanner from '@components/NotificationWhitelistReminderBanner';
import Workflows from '@features/admin/Workflows';

const WorkflowsPage = () => {
  return (
    <div className="flex flex-col gap-5">
      <NotificationWhitelistReminderBanner />
      <Workflows />
    </div>
  );
};

export default WorkflowsPage;
