import Button from '@lib/Common/Button';
import Modal from '@lib/Common/Modal';

import {
  LANGUAGE_TRANSLATION_KEYS,
  type PreferredLanguage
} from '@/constants/preferredLanguage';
import i18n from '@/i18n';

type LanguageChangeConfirmModalProps = {
  isOpen: boolean;
  fromLanguage: PreferredLanguage;
  toLanguage: PreferredLanguage;
  isConfirming?: boolean;
  onConfirm: () => void;
  onDeny: () => void;
};

const getLocalizedLanguageName = (
  language: PreferredLanguage,
  inLanguage: PreferredLanguage
) =>
  i18n.t(LANGUAGE_TRANSLATION_KEYS[language], {
    lng: inLanguage
  });

const LanguageChangeConfirmModal = ({
  isOpen,
  fromLanguage,
  toLanguage,
  isConfirming = false,
  onConfirm,
  onDeny
}: LanguageChangeConfirmModalProps) => {
  return (
    <Modal
      isOpen={isOpen}
      onClose={onDeny}
      title={i18n.t('language.changeConfirmTitle', { lng: fromLanguage })}
      width="sm"
      footer={
        <div className="flex w-full flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <Button
            type="button"
            variant="outline"
            title={i18n.t('language.deny', { lng: fromLanguage })}
            onClick={onDeny}
            isDisabled={isConfirming}
            className="min-h-11 w-full sm:w-auto"
            parentClassName="w-full sm:w-auto"
          />
          <Button
            type="button"
            variant="filled"
            title={i18n.t('language.confirm', { lng: fromLanguage })}
            onClick={onConfirm}
            isLoading={isConfirming}
            isDisabled={isConfirming}
            className="min-h-11 w-full sm:w-auto"
            parentClassName="w-full sm:w-auto"
          />
        </div>
      }
    >
      <p className="text-sm leading-6 text-muted-foreground">
        {i18n.t('language.changeConfirmMessage', {
          lng: fromLanguage,
          targetLanguage: getLocalizedLanguageName(toLanguage, fromLanguage)
        })}
      </p>
    </Modal>
  );
};

export default LanguageChangeConfirmModal;
