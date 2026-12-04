import { useSupportTicketHelpChat } from '@api/supportTickets';
import HelpChatMarkdown from '@features/help-chat/components/HelpChatMarkdown';
import { formatDateTime12Hour } from '@helper/dateUtils';
import { Icon } from '@lib/Common/Icon';
import { clsx } from 'clsx';
import { useTranslation } from 'react-i18next';

import {
  supportTicketText,
  supportTicketTextMuted,
  supportTicketTabScrollClass
} from '../utils/ui';

import { SupportTicketAvatar } from './SupportTicketUserChip';

type SupportTicketHelpChatTranscriptProps = {
  ticketId: string;
  enabled: boolean;
};

const FALLBACK_SNIPPET =
  "I don't have enough information to answer that right now";

export const SupportTicketHelpChatTranscript = ({
  ticketId,
  enabled
}: SupportTicketHelpChatTranscriptProps) => {
  const { t } = useTranslation('supportTickets');
  const { data, isLoading, isError } = useSupportTicketHelpChat(
    ticketId,
    enabled
  );

  if (isLoading) {
    return (
      <div className="space-y-4 rounded-xl border border-border bg-surface-secondary/40 p-4 dark:border-border/80">
        <div className="h-4 w-48 animate-pulse rounded bg-muted" />
        <div className="ml-auto h-16 w-3/5 animate-pulse rounded-2xl bg-muted" />
        <div className="h-20 w-4/5 animate-pulse rounded-2xl bg-muted" />
        <p className={`text-center text-xs ${supportTicketTextMuted}`}>
          {t('detail.helpChatLoading')}
        </p>
      </div>
    );
  }

  if (isError) {
    return (
      <div className="flex flex-col items-center gap-2 rounded-xl border border-border bg-surface-secondary/40 px-4 py-10 text-center dark:border-border/80">
        <Icon
          name="alerttriangle"
          className="icon-wrapper h-6 w-6 text-muted-foreground"
        />
        <p className={`text-sm ${supportTicketTextMuted}`}>
          {t('detail.helpChatError')}
        </p>
      </div>
    );
  }

  const rawMessages: unknown = data?.messages;
  const messages = Array.isArray(rawMessages)
    ? (rawMessages as NonNullable<typeof data>['messages']).filter(
        (message) => typeof message === 'object' && message !== null
      )
    : [];

  if (messages.length === 0) {
    return (
      <div className="flex flex-col items-center gap-2 rounded-xl border border-border bg-surface-secondary/40 px-4 py-10 text-center dark:border-border/80">
        <Icon
          name="supportticket"
          className="icon-wrapper h-6 w-6 text-muted-foreground"
        />
        <p className={`text-sm ${supportTicketTextMuted}`}>
          {t('detail.helpChatEmpty')}
        </p>
      </div>
    );
  }

  const escalatedCount = messages.filter((message) => message.escalated).length;

  return (
    <div className="flex max-h-[calc(100dvh-12rem)] min-h-0 flex-col overflow-hidden rounded-xl border border-border bg-surface-secondary/30 shadow-sm xl:max-h-full dark:border-border/80 dark:bg-card/40">
      <div className="flex shrink-0 flex-wrap items-start gap-3 border-b border-border bg-card/80 px-4 py-3 dark:border-border/70 dark:bg-card/60">
        <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-dsp-cta/10 text-dsp-cta ring-1 ring-inset ring-dsp-cta/20 dark:bg-dsp-link/12 dark:text-dsp-link dark:ring-dsp-link/25">
          <Icon
            name="supportticket"
            className="icon-wrapper h-4 w-4 text-current"
          />
        </span>
        <div className="min-w-0 flex-1">
          <p className={`text-sm font-semibold ${supportTicketText}`}>
            {t('detail.helpChatTitle')}
          </p>
          <p
            className={`mt-0.5 text-xs leading-relaxed ${supportTicketTextMuted}`}
          >
            {t('detail.helpChatHint')}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <span className="inline-flex items-center rounded-full bg-muted px-2.5 py-1 text-[11px] font-medium text-muted-foreground ring-1 ring-inset ring-border dark:bg-muted/50 dark:text-foreground/70">
            {t('detail.helpChatMessageCount', { count: messages.length })}
          </span>
          {escalatedCount > 0 ? (
            <span className="inline-flex items-center rounded-full bg-accent-warm/16 px-2.5 py-1 text-[11px] font-medium text-primary ring-1 ring-inset ring-accent-warm/35 dark:bg-accent-warm/18 dark:text-foreground dark:ring-accent-warm/40">
              {t('detail.helpChatEscalatedBadge')}
            </span>
          ) : null}
        </div>
      </div>

      <div
        className={clsx(
          'flex-1 space-y-4 px-4 py-4',
          supportTicketTabScrollClass
        )}
      >
        {messages.map((message) => {
          const isUser = message.role === 'USER';
          const assistantLabel =
            (typeof message.agentName === 'string'
              ? message.agentName.trim()
              : '') || t('detail.helpChatAssistant');
          const isFallback =
            !isUser &&
            typeof message.content === 'string' &&
            message.content.includes(FALLBACK_SNIPPET);

          return (
            <div
              key={message.id}
              className={clsx(
                'flex gap-2.5',
                isUser ? 'flex-row-reverse' : 'flex-row'
              )}
            >
              <SupportTicketAvatar
                name={isUser ? t('detail.helpChatUser') : assistantLabel}
                className={clsx(
                  'mt-1 h-8 w-8 text-[11px]',
                  isUser
                    ? 'bg-dsp-cta/15 text-dsp-cta ring-dsp-cta/25 dark:bg-dsp-link/18 dark:text-dsp-link dark:ring-dsp-link/30'
                    : undefined
                )}
              />
              <div
                className={clsx(
                  'flex min-w-0 max-w-[min(100%,36rem)] flex-col gap-1',
                  isUser ? 'items-end' : 'items-start'
                )}
              >
                <div className="flex flex-wrap items-center gap-2 px-1">
                  <span
                    className={`text-[11px] font-semibold uppercase tracking-wide ${supportTicketTextMuted}`}
                  >
                    {isUser ? t('detail.helpChatUser') : assistantLabel}
                  </span>
                  <span className={`text-[11px] ${supportTicketTextMuted}`}>
                    {formatDateTime12Hour(message.createdAt)}
                  </span>
                  {message.escalated ? (
                    <span className="rounded-full bg-accent-warm/16 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-primary ring-1 ring-inset ring-accent-warm/35 dark:bg-accent-warm/18 dark:text-foreground dark:ring-accent-warm/40">
                      {t('detail.helpChatEscalatedBadge')}
                    </span>
                  ) : null}
                </div>

                <div
                  className={clsx(
                    'rounded-2xl px-4 py-3 text-sm leading-relaxed shadow-sm',
                    isUser
                      ? 'rounded-tr-md bg-dsp-cta text-on-brand dark:bg-dsp-link'
                      : 'rounded-tl-md border border-border/70 bg-card text-foreground dark:border-border/60 dark:bg-muted/25'
                  )}
                >
                  {isUser ? (
                    <p className="whitespace-pre-wrap">{message.content}</p>
                  ) : (
                    <div
                      className={clsx(
                        !isUser && 'prose-invert:prose-p:text-foreground',
                        isUser ? 'text-white' : supportTicketText
                      )}
                    >
                      <HelpChatMarkdown content={message.content} />
                    </div>
                  )}

                  {isFallback ? (
                    <p
                      className={clsx(
                        'mt-3 border-t pt-2 text-xs',
                        isUser
                          ? 'border-white/25 text-white/85'
                          : `border-border dark:border-border/70 ${supportTicketTextMuted}`
                      )}
                    >
                      {t('detail.helpChatFallbackNote')}
                    </p>
                  ) : null}

                  {message.supportTicket?.ticketNumber ? (
                    <div
                      className={clsx(
                        'mt-3 rounded-lg border px-3 py-2 text-xs',
                        isUser
                          ? 'border-white/25 bg-white/10 text-white'
                          : 'border-border bg-surface-secondary/60 text-foreground dark:border-border/70 dark:bg-background/30'
                      )}
                    >
                      <p className="font-semibold">
                        {t('detail.helpChatTicketLinked', {
                          ticketNumber: message.supportTicket.ticketNumber
                        })}
                      </p>
                    </div>
                  ) : null}
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
