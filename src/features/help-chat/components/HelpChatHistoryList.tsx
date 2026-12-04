import Icon from '@lib/Common/Icon';
import clsx from 'clsx';
import { useTranslation } from 'react-i18next';

import type { HelpChatSessionListItemDTO } from '@api/types/helpChat.dto';

type HelpChatHistoryListProps = {
  sessions: HelpChatSessionListItemDTO[];
  activeSessionId: string | null;
  isLoading: boolean;
  onSelect: (sessionId: string) => void;
};

function formatSessionTime(iso: string | null, locale: string): string {
  if (!iso) {
    return '';
  }
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) {
    return '';
  }
  return new Intl.DateTimeFormat(locale, {
    dateStyle: 'medium',
    timeStyle: 'short'
  }).format(date);
}

const HelpChatHistoryList = ({
  sessions,
  activeSessionId,
  isLoading,
  onSelect
}: HelpChatHistoryListProps) => {
  const { t, i18n } = useTranslation('helpChat');

  if (isLoading) {
    return (
      <div className="rounded-xl bg-surface-secondary p-4 text-sm text-text-secondary">
        {t('historyLoading')}
      </div>
    );
  }

  if (sessions.length === 0) {
    return (
      <div className="rounded-xl bg-surface-secondary p-4 text-sm text-text-secondary">
        <p>{t('historyEmpty')}</p>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-3">
      <p className="text-xs text-text-secondary">{t('historyContinueHint')}</p>
      <ul className="flex flex-col gap-2" role="list">
        {sessions.map((session) => {
          const isCurrent = session.sessionId === activeSessionId;
          const timestamp = formatSessionTime(
            session.lastMessageAt ?? session.startedAt,
            i18n.language
          );
          const title = session.preview?.trim() || t('historyUntitled');
          const badge = session.humanHandoffActive
            ? t('historyBadgeLive')
            : t('historyBadgeAi');

          return (
            <li key={session.sessionId}>
              <button
                type="button"
                onClick={() => onSelect(session.sessionId)}
                className={clsx(
                  'flex w-full cursor-pointer items-start gap-3 rounded-xl border px-3 py-3 text-left transition',
                  'border-border bg-white hover:border-primary/40 hover:bg-surface-secondary',
                  'dark:border-base200 dark:bg-base400 dark:hover:bg-base300',
                  isCurrent && 'border-primary/50 ring-1 ring-primary/30'
                )}
              >
                <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
                  <Icon
                    name={session.humanHandoffActive ? 'message' : 'chatbot'}
                    className="h-4 w-4"
                  />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-start justify-between gap-2">
                    <p className="line-clamp-2 text-sm font-medium text-text-primary">
                      {title}
                    </p>
                    <Icon
                      name="chevronRight"
                      className="mt-0.5 h-4 w-4 shrink-0 text-text-secondary"
                    />
                  </div>
                  <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-text-secondary">
                    <span
                      className={clsx(
                        'rounded-md px-1.5 py-0.5 font-medium',
                        session.humanHandoffActive
                          ? 'bg-amber-100 text-amber-900 dark:bg-amber-900/40 dark:text-amber-100'
                          : 'bg-surface-secondary text-text-secondary'
                      )}
                    >
                      {badge}
                    </span>
                    {isCurrent && (
                      <span className="font-medium text-primary">
                        {t('historyCurrent')}
                      </span>
                    )}
                    {timestamp && <span>{timestamp}</span>}
                  </div>
                </div>
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
};

export default HelpChatHistoryList;
