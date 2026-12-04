import Icon from '@lib/Common/Icon';
import clsx from 'clsx';
import { createPortal } from 'react-dom';
import { useTranslation } from 'react-i18next';

import { useIsAnyModalOpen } from '@/hooks/useIsAnyModalOpen';

import { useHelpChat } from '../HelpChatProvider';
import { useDraggableFabPosition } from '../hooks/useDraggableFabPosition';

const HelpChatFab = () => {
  const { t } = useTranslation('helpChat');
  const { openDrawer, isInitializing, isDrawerOpen } = useHelpChat();
  const isAnyModalOpen = useIsAnyModalOpen();
  const {
    position,
    onPointerDown,
    onPointerMove,
    onPointerUp,
    onPointerCancel,
    consumeClickIfDragged
  } = useDraggableFabPosition();

  if (isDrawerOpen || isAnyModalOpen || !position) {
    return null;
  }

  return createPortal(
    <button
      type="button"
      aria-label={t('fabAriaLabel')}
      title={t('fabTitle')}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={onPointerCancel}
      onClick={() => {
        if (consumeClickIfDragged()) return;
        void openDrawer();
      }}
      disabled={isInitializing}
      className={clsx(
        'fixed z-[10001] flex h-14 w-14 touch-none items-center justify-center rounded-2xl',
        'bg-primary text-white shadow-[0_8px_24px_rgba(0,0,0,0.18)]',
        'cursor-grab active:cursor-grabbing',
        'transition-[transform,box-shadow] hover:scale-[1.02]',
        'disabled:cursor-not-allowed disabled:opacity-70'
      )}
      style={{
        left: position.x,
        top: position.y
      }}
    >
      {isInitializing ? (
        <span className="h-5 w-5 animate-spin rounded-full border-2 border-white/30 border-t-white" />
      ) : (
        <Icon name="chatbot" className="icon-wrapper h-6 w-6 text-white" />
      )}
    </button>,
    document.body
  );
};

export default HelpChatFab;
