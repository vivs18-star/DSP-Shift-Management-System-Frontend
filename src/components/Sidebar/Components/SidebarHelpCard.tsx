import { useHelpChat } from '@features/help-chat/HelpChatProvider';
import Icon from '@lib/Common/Icon';
import clsx from 'clsx';
import { useTranslation } from 'react-i18next';

type SidebarHelpCardProps = {
  isSidebarOpen: boolean;
  onAfterOpen?: () => void;
};

const SidebarHelpCard = ({
  isSidebarOpen,
  onAfterOpen
}: SidebarHelpCardProps) => {
  const { t } = useTranslation('dsp');
  const { openDrawer, isInitializing, enabled, isStatusLoading } =
    useHelpChat();

  if (!isSidebarOpen || (!isStatusLoading && !enabled)) {
    return null;
  }

  const handleContactSupport = () => {
    openDrawer();
    onAfterOpen?.();
  };

  return (
    <div className="sidebar-help-card rounded-xl border border-sidebar-border bg-sidebar-accent p-4">
      <p className="text-[16px] font-semibold text-sidebar-foreground">
        {t('sidebarHelp.title')}
      </p>
      <p className="sidebar-help-card-subtext mt-[4px] text-[13px] leading-relaxed text-sidebar-foreground/75">
        {t('sidebarHelp.subtitle')}
      </p>
      <button
        type="button"
        onClick={handleContactSupport}
        disabled={isInitializing || isStatusLoading}
        className={clsx(
          'mt-[16px] flex h-[48px] w-full items-center justify-center gap-2 rounded-lg cursor-pointer',
          'bg-sidebar-active border border-sidebar-active text-[16px] font-medium text-sidebar-active-foreground transition-opacity',
          'hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-60'
        )}
      >
        {isInitializing || isStatusLoading ? (
          <span className="h-4 w-4 animate-spin rounded-full border-2 border-transparent border-t-current" />
        ) : (
          <>
            {t('sidebarHelp.contactSupport')}
            <Icon
              name="newpage"
              className="icon-wrapper h-4 w-4 fill-current"
            />
          </>
        )}
      </button>
    </div>
  );
};

export default SidebarHelpCard;
