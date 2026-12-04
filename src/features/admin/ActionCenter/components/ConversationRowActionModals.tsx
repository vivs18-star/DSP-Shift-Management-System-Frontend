import ConfirmationModal from '@lib/Common/ConfirmationModal';
import { useTranslation } from 'react-i18next';

import type { ConversationRowActions } from '../hooks/useConversationRowActions';

type ConversationRowActionModalsProps = {
  rowActions: ConversationRowActions;
  showDelete?: boolean;
};

const ConversationRowActionModals = ({
  rowActions,
  showDelete = false
}: ConversationRowActionModalsProps) => {
  const { t } = useTranslation(['actionCenter', 'common']);

  return (
    <>
      <ConfirmationModal
        isOpen={Boolean(rowActions.chatPendingArchive)}
        onClose={rowActions.cancelRowArchive}
        onConfirm={() => void rowActions.confirmRowArchive()}
        title={t('modals.archiveConversationTitle')}
        description={t('modals.archiveConversationDescription')}
        confirmButtonText={t('modals.archive')}
        cancelButtonText={t('modals.cancel')}
        iconName="archive"
        confirmButtonVariant="filled"
        isLoading={rowActions.isArchiving}
      />

      <ConfirmationModal
        isOpen={Boolean(rowActions.chatPendingRestore)}
        onClose={rowActions.cancelRowRestore}
        onConfirm={() => void rowActions.confirmRowRestore()}
        title={t('modals.restoreConversationTitle')}
        description={t('modals.restoreConversationDescription')}
        confirmButtonText={t('modals.restore')}
        cancelButtonText={t('modals.cancel')}
        iconName="reset"
        confirmButtonVariant="filled"
        isLoading={rowActions.isRestoring}
      />

      {showDelete ? (
        <ConfirmationModal
          isOpen={Boolean(rowActions.chatPendingDelete)}
          onClose={rowActions.cancelRowDelete}
          onConfirm={() => void rowActions.confirmRowDelete()}
          title={t('modals.deleteChatThreadTitle')}
          description={t('modals.deleteChatThreadDescription')}
          confirmButtonText={t('common:buttons.delete')}
          cancelButtonText={t('modals.cancel')}
          confirmButtonVariant="danger"
          iconName="delete"
          isLoading={rowActions.isDeleting}
        />
      ) : null}
    </>
  );
};

export default ConversationRowActionModals;
