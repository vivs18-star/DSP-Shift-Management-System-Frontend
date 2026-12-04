import { useState } from 'react';

import Button from '@lib/Common/Button';
import { Icon } from '@lib/Common/Icon';
import { useTranslation } from 'react-i18next';

interface EditSuggestionModalProps {
  isOpen: boolean;
  onClose: () => void;
  initialText: string;
  onSubmit: (editedText: string) => void;
  isSubmitting?: boolean;
}

export const EditSuggestionModal = ({
  isOpen,
  onClose,
  initialText,
  onSubmit,
  isSubmitting
}: EditSuggestionModalProps) => {
  const { t } = useTranslation(['aiAssist', 'common']);
  const [text, setText] = useState(initialText);

  if (!isOpen) return null;

  const handleSubmit = () => {
    const trimmed = text.trim();
    if (!trimmed) return;
    onSubmit(trimmed);
  };

  return (
    <>
      <div className="fixed inset-0 bg-black/40 z-50" onClick={onClose} />
      <div className="fixed inset-0 flex items-center justify-center z-50 pointer-events-none">
        <div className="bg-white rounded-lg shadow-xl w-full max-w-lg pointer-events-auto">
          <div className="flex items-center justify-between p-4 border-b border-gray-200">
            <h3 className="text-lg font-medium text-gray-900">
              {t('editSuggestionModal.title')}
            </h3>
            <Button
              variant="none"
              onClick={onClose}
              className="p-1! hover:bg-gray-100 rounded"
              icon={<Icon name="close" className="w-5 h-5 text-gray-500" />}
            />
          </div>

          <div className="p-4">
            <p className="text-sm text-gray-600 mb-3">
              {t('editSuggestionModal.description')}
            </p>
            <textarea
              value={text}
              onChange={(e) => setText(e.target.value)}
              rows={6}
              className="w-full border border-gray-300 rounded-md px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-cyan-500 focus:border-cyan-500 resize-y"
            />
          </div>

          <div className="flex justify-end gap-3 p-4 border-t border-gray-200">
            <Button
              variant="none"
              onClick={onClose}
              className="px-4! py-2! text-sm! text-gray-700 border border-gray-300 rounded-md hover:bg-gray-50"
              title={t('common:buttons.cancel')}
            />
            <Button
              variant="none"
              onClick={handleSubmit}
              isDisabled={!text.trim() || isSubmitting}
              className="px-4! py-2! text-sm! bg-blue-600 text-white rounded-md hover:bg-blue-700 disabled:opacity-50"
              title={
                isSubmitting
                  ? t('editSuggestionModal.submitting')
                  : t('editSuggestionModal.acceptWithEdits')
              }
            />
          </div>
        </div>
      </div>
    </>
  );
};
