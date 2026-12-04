import NotificationWhitelistReminderBanner from '@components/NotificationWhitelistReminderBanner';
import EmailAlertSystem from '@features/admin/EmailAlertSystem';

const EmailAlertSystemPage = () => {
  return (
    <div className="flex flex-col gap-5">
      <NotificationWhitelistReminderBanner />
      <EmailAlertSystem />
    </div>
  );
};

export default EmailAlertSystemPage;
