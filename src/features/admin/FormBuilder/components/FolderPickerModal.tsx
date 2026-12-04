import React, { useState } from 'react';

import Button from '@lib/Common/Button';
import FolderTreeView, {
  type FolderTreeItem
} from '@lib/Common/FolderTreeView';
import Modal from '@lib/Common/Modal';
import { useTranslation } from 'react-i18next';

interface FolderPickerModalProps {
  isOpen: boolean;
  onClose: () => void;
  onConfirm: (folderId: string) => void;
  folders: FolderTreeItem[];
  currentFolderId?: string | null;
  title?: string;
  subtitle?: string;
  isLoading?: boolean;
}

const FolderPickerModal: React.FC<FolderPickerModalProps> = ({
  isOpen,
  onClose,
  onConfirm,
  folders,
  currentFolderId,
  title,
  subtitle,
  isLoading = false
}) => {
  const { t } = useTranslation('formBuilder');
  const { t: tCommon } = useTranslation('common');
  const [selectedFolderId, setSelectedFolderId] = useState<string | null>(null);

  const handleConfirm = () => {
    if (selectedFolderId) {
      onConfirm(selectedFolderId);
    }
  };

  const handleClose = () => {
    setSelectedFolderId(null);
    onClose();
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={handleClose}
      title={title ?? t('moveModal.moveToFolder')}
      width="sm"
      footer={
        <div className="flex justify-end gap-2">
          <Button
            variant="outline"
            title={tCommon('buttons.cancel')}
            onClick={handleClose}
          />
          <Button
            variant="filled"
            title={t('moveModal.moveHere')}
            onClick={handleConfirm}
            isDisabled={
              !selectedFolderId || selectedFolderId === currentFolderId
            }
            isLoading={isLoading}
          />
        </div>
      }
    >
      {subtitle && (
        <p className="text-sm text-muted-foreground mb-3">{subtitle}</p>
      )}
      <div className="max-h-[320px] overflow-y-auto">
        <FolderTreeView
          folders={folders}
          selectedId={selectedFolderId}
          currentId={currentFolderId}
          onSelect={setSelectedFolderId}
        />
      </div>
    </Modal>
  );
};

export default FolderPickerModal;
