import NotificationWhitelistReminderBanner from '@components/NotificationWhitelistReminderBanner';
import AuditLogs from '@features/admin/AuditLogs';

const AuditLogsPage = () => {
  return (
    <div className="flex flex-col gap-5">
      <NotificationWhitelistReminderBanner />
      <AuditLogs />
    </div>
  );
};

export default AuditLogsPage;
