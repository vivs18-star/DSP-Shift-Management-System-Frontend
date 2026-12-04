const REMINDER_MESSAGE =
  'Reminder: No notifications of any kind will be sent to any email or phone number not associated to a current user in our system.';

const NotificationWhitelistReminderBanner = () => {
  return (
    <div
      role="status"
      aria-live="polite"
      className="rounded-md border border-red-400 dark:border-red-600 bg-card px-4 py-2.5 text-center text-sm leading-5 text-red-600 dark:text-red-400"
    >
      {REMINDER_MESSAGE}
    </div>
  );
};

export default NotificationWhitelistReminderBanner;
