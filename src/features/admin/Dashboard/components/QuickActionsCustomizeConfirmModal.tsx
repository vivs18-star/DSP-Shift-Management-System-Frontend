import { useSaveDashboardQuickActionPreferences } from '@api/dashboard';
import ConfirmationModal from '@lib/Common/ConfirmationModal';
import { toast } from '@lib/Common/Toast/toast';
import { useTranslation } from 'react-i18next';

import { useDashboardCustomizeOptional } from '../context/DashboardCustomizeContext';

const QuickActionsCustomizeConfirmModal = () => {
  const { t } = useTranslation('dashboard');
  const customize = useDashboardCustomizeOptional();
  const saveQuickActionPreferences = useSaveDashboardQuickActionPreferences();

  const pendingToggle = customize?.pendingQuickActionToggle ?? null;
  const isOpen = customize?.isCustomizeMode === true && pendingToggle != null;

  const handleConfirm = async () => {
    if (!customize || !pendingToggle) return;

    const nextDisabledPaths = new Set(customize.draftDisabledQuickActionPaths);
    if (pendingToggle.mode === 'disable') {
      nextDisabledPaths.add(pendingToggle.path);
    } else {
      nextDisabledPaths.delete(pendingToggle.path);
    }

    const disabledPathsList = [...nextDisabledPaths];
    const previousDisabledPaths = customize.draftDisabledQuickActionPaths;
    customize.setDraftDisabledQuickActionPaths(disabledPathsList);

    try {
      await saveQuickActionPreferences.mutateAsync({
        disabledPaths: disabledPathsList
      });
      customize.cancelQuickActionToggle();
    } catch {
      customize.setDraftDisabledQuickActionPaths(previousDisabledPaths);
      toast.error(t('quickActionsCustomize.saveError'));
    }
  };

  return (
    <ConfirmationModal
      isOpen={isOpen}
      onClose={() => customize?.cancelQuickActionToggle()}
      onConfirm={handleConfirm}
      isLoading={saveQuickActionPreferences.isPending}
      title={
        pendingToggle?.mode === 'enable'
          ? t('quickActionsCustomize.enableConfirmTitle')
          : t('quickActionsCustomize.disableConfirmTitle')
      }
      description=""
      confirmButtonText={t('quickActionsCustomize.confirm')}
      cancelButtonText={t('quickActionsCustomize.cancel')}
      parentClassName="!z-[130]"
    />
  );
};

export default QuickActionsCustomizeConfirmModal;
