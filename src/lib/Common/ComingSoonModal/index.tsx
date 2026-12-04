import Modal from '@lib/Common/Modal';
import { useTranslation } from 'react-i18next';

type ComingSoonModalProps = {
  isOpen: boolean;
  onClose: () => void;
  title?: string;
  message?: string;
  className?: string;
  parentClassName?: string;
};

/**
 * Shared “Coming soon” dialog for features that are intentionally gated off.
 */
const ComingSoonModal = ({
  isOpen,
  onClose,
  title,
  message,
  className,
  parentClassName
}: ComingSoonModalProps) => {
  const { t } = useTranslation('common');

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={title ?? t('comingSoon.title')}
      className={className ?? 'w-[400px] max-w-full'}
      parentClassName={parentClassName}
      parentTitleInnerClassName="flex items-center justify-between"
      footer={
        <button
          type="button"
          onClick={onClose}
          className="h-[38px] cursor-pointer whitespace-pre px-[14px] text-[12px] sm:text-[14px] text-grey500 font-medium border-[1px] border-mediumDarkBorder rounded-[6px] flex items-center justify-center md:h-[42px] w-auto dark:border-base200"
        >
          <span className="inline-block">{t('buttons.close')}</span>
        </button>
      }
    >
      <div className="py-[20px] sm:py-[40px]">
        <p className="text-[14px] text-grey500 w-[300px] max-w-full mx-auto">
          {message ?? t('comingSoon.message')}
        </p>
      </div>
    </Modal>
  );
};

export default ComingSoonModal;
