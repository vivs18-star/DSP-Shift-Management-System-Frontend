import { USER_ROLE } from '@api/types/user.dto';
import ClientFormCareSettingTile from '@features/admin/Clients/components/ClientFormCareSettingTile';
import { currentUser } from '@redux/ducks/user';
import { useAppSelector } from '@redux/hooks';
import { useTranslation } from 'react-i18next';

export function useCanManageCareRatios() {
  const user = useAppSelector(currentUser);
  return (
    user.role?.slug === USER_ROLE.ADMIN ||
    user.role?.slug === USER_ROLE.SUPERADMIN
  );
}

export default function AllowOneToTwoCareToggle({
  checked,
  onChange
}: {
  checked: boolean;
  onChange: (checked: boolean) => void;
}) {
  const { t } = useTranslation('users');
  return (
    <ClientFormCareSettingTile
      title={t('allowOneToTwoCare', { defaultValue: 'Allow 1 to 2 Care' })}
      description={t('allowOneToTwoCareHint', {
        defaultValue:
          'Allow this DSP to clock into two clients at the same time. Each client keeps a separate shift.'
      })}
      checked={checked}
      onChange={onChange}
    />
  );
}
