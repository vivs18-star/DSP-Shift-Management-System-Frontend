import NotificationWhitelistReminderBanner from '@components/NotificationWhitelistReminderBanner';
import FormBuilder from '@features/admin/FormBuilder';

const FormBuilderPage = () => {
  return (
    <div className="flex flex-col gap-5">
      <NotificationWhitelistReminderBanner />
      <FormBuilder />
    </div>
  );
};

export default FormBuilderPage;
