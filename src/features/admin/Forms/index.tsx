import { ROUTES } from '@constant/routesPath';
import AssignedForms from '@features/Caregiver/Forms/AssignedForms';
import { currentUser } from '@redux/ducks/user';
import { useTranslation } from 'react-i18next';
import { useSelector } from 'react-redux';
import { Link } from 'react-router-dom';

const AdminForms = () => {
  const { t } = useTranslation('forms');
  const permissions = useSelector(currentUser)?.permissions;
  const canManageTemplates = permissions?.FORM_BUILDER?.canView ?? false;

  const headerAction = canManageTemplates ? (
    <Link
      to={ROUTES.ADMIN_FORM_BUILDER.path}
      className="inline-flex items-center rounded-md border border-border px-3 py-2 text-sm font-medium text-card-foreground hover:bg-muted"
    >
      {t('assignViaBuilder')}
    </Link>
  ) : null;

  return <AssignedForms headerAction={headerAction} />;
};

export default AdminForms;
