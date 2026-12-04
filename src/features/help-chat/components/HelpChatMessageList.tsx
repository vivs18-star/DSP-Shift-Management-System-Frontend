import { useEffect, useRef } from 'react';

import { getSupportTicketDetailPath } from '@features/admin/SupportTickets/utils/paths';
import usePermission from '@hooks/usePermission';
import { currentUser } from '@redux/ducks/user';
import { useAppSelector } from '@redux/hooks';
import clsx from 'clsx';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';

import { toMessageText } from '../utils/markdownContent';
import { getPreHandoffSessionMessages } from '../utils/sessionMessages';

import HelpChatMarkdown from './HelpChatMarkdown';
import HelpChatTypingIndicator from './HelpChatTypingIndicator';
import StarterPrompts from './StarterPrompts';

import type {
  HelpChatLiveMessageDTO,
  HelpChatMessageDTO,
  HelpChatSupportTicketDTO
} from '@api/types/helpChat.dto';

type HelpChatMessageListProps = {
  messages: HelpChatMessageDTO[];
  liveMessages?: HelpChatLiveMessageDTO[];
  isLiveMode?: boolean;
  supportTicket?: HelpChatSupportTicketDTO | null;
  starterPrompts?: string[];
  onSelectPrompt?: (prompt: string) => void;
  promptsDisabled?: boolean;
  isSending?: boolean;
  onNavigate?: (path: string) => void;
};

const HelpChatMessageList = ({
  messages,
  liveMessages: rawLiveMessages = [],
  isLiveMode = false,
  supportTicket = null,
  starterPrompts = [],
  onSelectPrompt,
  promptsDisabled = false,
  isSending = false,
  onNavigate
}: HelpChatMessageListProps) => {
  const { t } = useTranslation('helpChat');
  const { canView: canViewSupportTickets } = usePermission('SUPPORT_TICKETS');
  const authUser = useAppSelector(currentUser);
  const bottomRef = useRef<HTMLDivElement>(null);
  // Live thread comes straight from the session payload (#1071).
  const liveMessages = Array.isArray(rawLiveMessages)
    ? rawLiveMessages.filter(
        (message): message is HelpChatLiveMessageDTO =>
          typeof message === 'object' && message !== null
      )
    : [];
  const sessionMessages = getPreHandoffSessionMessages(messages, {
    isLiveMode,
    hasLiveMessages: liveMessages.length > 0
  });
  const hasMessages = sessionMessages.length > 0 || liveMessages.length > 0;
  const currentUserId = authUser?.id;

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [sessionMessages.length, liveMessages.length, isSending]);

  return (
    <div className="flex flex-col gap-3">
      {!hasMessages && !isSending && (
        <div className="rounded-xl bg-surface-secondary p-4 text-sm text-text-secondary">
          {t('emptyState')}
        </div>
      )}

      {starterPrompts.length > 0 && onSelectPrompt && (
        <StarterPrompts
          prompts={starterPrompts}
          disabled={promptsDisabled}
          onSelect={onSelectPrompt}
        />
      )}

      {sessionMessages.map((message) => {
        const isUser = message.role === 'USER';
        const isStaff = message.role === 'STAFF';
        const isSystem = message.role === 'SYSTEM';

        if (isSystem) {
          return (
            <div key={message.id} className="flex justify-center">
              <p className="rounded-full bg-surface-secondary px-3 py-1 text-center text-xs text-text-secondary">
                {toMessageText(message.content)}
              </p>
            </div>
          );
        }

        return (
          <div
            key={message.id}
            className={clsx('flex', isUser ? 'justify-end' : 'justify-start')}
          >
            <div
              className={clsx(
                'max-w-[85%] rounded-2xl px-4 py-3 text-sm',
                isUser
                  ? 'rounded-br-md bg-primary text-white'
                  : isStaff
                    ? 'rounded-bl-md border border-primary/20 bg-primary/5 text-text'
                    : 'rounded-bl-md bg-surface-secondary text-text'
              )}
            >
              {isStaff && (
                <p className="mb-1 text-[11px] font-semibold text-primary">
                  {t('supportAgent')}
                </p>
              )}
              {isUser || isStaff ? (
                <p className="whitespace-pre-wrap">
                  {toMessageText(message.content)}
                </p>
              ) : (
                <>
                  <HelpChatMarkdown
                    content={message.content}
                    onInternalNavigate={onNavigate}
                  />
                  {message.supportTicket && (
                    <div className="mt-3 rounded-lg border border-border bg-surface p-3">
                      <p className="font-semibold">
                        {t('ticketCreated', {
                          ticketNumber: toMessageText(
                            message.supportTicket.ticketNumber
                          )
                        })}
                      </p>
                      {canViewSupportTickets &&
                      typeof message.supportTicket.localId === 'string' &&
                      message.supportTicket.localId ? (
                        <Link
                          to={getSupportTicketDetailPath(
                            message.supportTicket.localId,
                            authUser?.role?.slug
                          )}
                          className="mt-1 inline-flex font-semibold text-dsp-link hover:underline"
                        >
                          {t('viewTicket')}
                        </Link>
                      ) : (
                        <p className="mt-1 text-xs text-text-secondary">
                          {t('supportTeamNotified')}
                        </p>
                      )}
                    </div>
                  )}
                </>
              )}
            </div>
          </div>
        );
      })}

      {isLiveMode && (
        <div className="my-1 flex items-center gap-2">
          <div className="h-px flex-1 bg-border" />
          <p className="shrink-0 text-[11px] font-semibold uppercase tracking-wide text-text-secondary">
            {supportTicket?.ticketNumber
              ? t('liveHandoffLabelTicket', {
                  ticketNumber: supportTicket.ticketNumber
                })
              : t('liveHandoffLabel')}
          </p>
          <div className="h-px flex-1 bg-border" />
        </div>
      )}

      {liveMessages.map((message) => {
        const isMine = Boolean(
          currentUserId && message.author?.id === currentUserId
        );
        const authorLabel =
          toMessageText(message.author?.name).trim() ||
          (isMine ? t('you') : t('supportAgent'));

        return (
          <div
            key={`live-${message.id}`}
            className={clsx('flex', isMine ? 'justify-end' : 'justify-start')}
          >
            <div
              className={clsx(
                'max-w-[85%] rounded-2xl px-4 py-3 text-sm',
                isMine
                  ? 'rounded-br-md bg-primary text-white'
                  : 'rounded-bl-md bg-surface-secondary text-text'
              )}
            >
              {!isMine && (
                <p className="mb-1 text-[11px] font-semibold text-text-secondary">
                  {authorLabel}
                </p>
              )}
              <p className="whitespace-pre-wrap">
                {toMessageText(message.body)}
              </p>
            </div>
          </div>
        );
      })}

      {isSending && <HelpChatTypingIndicator />}

      <div ref={bottomRef} />
    </div>
  );
};

export default HelpChatMessageList;
