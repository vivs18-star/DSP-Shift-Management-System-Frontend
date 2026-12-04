import Icon from '@lib/Common/Icon';
import { createPortal } from 'react-dom';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';

import { useHelpChat } from '../HelpChatProvider';

import HelpChatComposer from './HelpChatComposer';
import HelpChatHistoryList from './HelpChatHistoryList';
import HelpChatMessageList from './HelpChatMessageList';

const cornerPositionStyle = {
  right: 'max(1rem, env(safe-area-inset-right, 0px))',
  bottom: 'max(1rem, env(safe-area-inset-bottom, 0px))'
} as const;

const HelpChatDrawer = () => {
  const { t } = useTranslation('helpChat');
  const navigate = useNavigate();
  const {
    isDrawerOpen,
    closeDrawer,
    messages,
    liveMessages,
    starterPrompts,
    sendMessage,
    requestLiveSupport,
    hasLiveSupportQueued,
    humanHandoffActive,
    supportTicket,
    isSending,
    isReady,
    drawerView,
    historySessions,
    isHistoryLoading,
    isResumingSession,
    activeSessionId,
    openHistory,
    closeHistory,
    openHistorySession,
    startNewChat,
    endChat
  } = useHelpChat();

  if (!isDrawerOpen) {
    return null;
  }

  const isLive = humanHandoffActive;
  const isHistoryList = drawerView === 'history';
  const showComposer = drawerView === 'chat';

  const title = isHistoryList
    ? t('historyTitle')
    : isLive
      ? t('liveTitle')
      : t('title');

  const subtitle = isHistoryList
    ? t('historySubtitle')
    : isLive
      ? supportTicket?.ticketNumber
        ? t('liveSubtitleTicket', {
            ticketNumber: supportTicket.ticketNumber
          })
        : t('liveSubtitle')
      : t('subtitle');

  return createPortal(
    <div
      // className="fixed z-[10001] flex w-[min(100vw-2rem,450px)] flex-col overflow-hidden rounded-2xl border border-mediumDarkBorder bg-white shadow-[0_12px_40px_rgba(0,0,0,0.18)] dark:border-base200 dark:bg-base400"
      className="fixed z-[10001] flex w-[min(100vw-2rem,450px)] flex-col overflow-hidden rounded-2xl border border-mediumDarkBorder bg-white shadow-[0_12px_40px_rgba(0,0,0,0.18)] dark:border-base200 dark:bg-base400"
      style={{
        ...cornerPositionStyle,
        height:
          // 'min(680px, calc(100dvh - 2rem - env(safe-area-inset-bottom, 0px)))'
          'min(680px, calc(100dvh - 2rem - env(safe-area-inset-bottom, 0px)))'
      }}
      role="dialog"
      aria-label={title}
    >
      <div className="flex items-center justify-between border-b border-border bg-primary px-4 py-3 text-white">
        <div className="flex min-w-0 items-center gap-2">
          {isHistoryList && (
            <button
              type="button"
              aria-label={t('historyBack')}
              onClick={closeHistory}
              className="flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-lg bg-white/15 transition hover:bg-white/25"
            >
              <Icon name="arrowLeft" className="h-4 w-4 stroke-white" />
            </button>
          )}
          <div className="flex min-w-0 items-center gap-3">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-white/15">
              <Icon
                name={isHistoryList ? 'clock' : isLive ? 'message' : 'chatbot'}
                className="h-5 w-5 text-white"
              />
            </div>
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold leading-tight">
                {title}
              </p>
              <p className="truncate text-xs text-white/80">{subtitle}</p>
            </div>
          </div>
        </div>
        <div className="flex shrink-0 items-center gap-1">
          {drawerView === 'chat' && (
            <button
              type="button"
              aria-label={t('historyOpen')}
              onClick={openHistory}
              className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg bg-white/15 transition hover:bg-white/25"
            >
              <Icon name="clock" className="h-4 w-4 stroke-white" />
            </button>
          )}
          {isHistoryList && (
            <button
              type="button"
              aria-label={t('historyNewChat')}
              onClick={() => {
                void startNewChat();
              }}
              className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg bg-white/15 transition hover:bg-white/25"
            >
              <Icon name="plus" className="h-4 w-4 stroke-white" />
            </button>
          )}
          {drawerView === 'chat' && activeSessionId ? (
            <button
              type="button"
              aria-label={t('endChat')}
              title={t('endChat')}
              onClick={() => {
                void endChat();
              }}
              className="flex h-8 cursor-pointer items-center justify-center rounded-lg bg-white/15 px-2 text-[11px] font-semibold transition hover:bg-white/25"
            >
              {t('endChat')}
            </button>
          ) : null}
          <button
            type="button"
            aria-label={t('close')}
            onClick={closeDrawer}
            className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg bg-white/15 transition hover:bg-white/25"
          >
            <Icon name="x" className="h-4 w-4 stroke-white" />
          </button>
        </div>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto p-4">
        {isHistoryList ? (
          <HelpChatHistoryList
            sessions={historySessions}
            activeSessionId={activeSessionId}
            isLoading={isHistoryLoading || isResumingSession}
            onSelect={(sessionId) => {
              void openHistorySession(sessionId);
            }}
          />
        ) : (
          <HelpChatMessageList
            messages={messages}
            liveMessages={liveMessages}
            isLiveMode={isLive}
            supportTicket={supportTicket}
            starterPrompts={isLive ? [] : starterPrompts}
            promptsDisabled={!isReady || isSending || isLive}
            onSelectPrompt={(prompt) => {
              void sendMessage(prompt);
            }}
            isSending={isSending}
            onNavigate={(path) => {
              closeDrawer();
              navigate(path);
            }}
          />
        )}
      </div>

      {showComposer ? (
        <div className="border-t border-border bg-card p-4">
          <HelpChatComposer
            onSend={sendMessage}
            onRequestLiveSupport={requestLiveSupport}
            showLiveSupport={!hasLiveSupportQueued}
            isSending={isSending}
            disabled={!isReady}
            placeholder={
              isLive ? t('liveComposerPlaceholder') : t('composerPlaceholder')
            }
          />
        </div>
      ) : (
        <div className="border-t border-border bg-card p-4">
          <button
            type="button"
            onClick={() => {
              void startNewChat();
            }}
            className="flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-primary px-3 py-2.5 text-sm font-semibold text-white transition hover:opacity-90"
          >
            <Icon name="plus" className="h-4 w-4 stroke-white" />
            {t('historyNewChat')}
          </button>
        </div>
      )}
    </div>,
    document.body
  );
};

export default HelpChatDrawer;
