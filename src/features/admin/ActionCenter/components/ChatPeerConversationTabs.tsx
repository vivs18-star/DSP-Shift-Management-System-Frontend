import clsx from 'clsx';
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useTranslation } from 'react-i18next';

import type { ChatThreadTagItem, DirectThreadSummary } from '@/api/chat';
import Icon, { type IconNameType } from '@/lib/Common/Icon';
import Select, { type OptionTypeGlobal } from '@/lib/Common/Select';
import Tooltip from '@/lib/Common/Tooltip';

import { directThreadTabLabel } from '../utils/chatPeerInbox';
import { actionCenterFilterSelectStyles } from '../utils/actionCenterTokens';

const VISIBLE_TAG_CHIP_LIMIT = 4;
const TAG_POPOVER_CLOSE_MS = 120;

type ChatPeerConversationTabsProps = {
  threads: DirectThreadSummary[];
  activeThreadId: string;
  onSelectThread: (threadId: string) => void;
  variant?: 'default' | 'dsp';
};

const tagChipClassByKind: Record<ChatThreadTagItem['kind'], string> = {
  User: 'bg-blue-50 text-blue-800 border-blue-200 dark:bg-blue-950/40 dark:text-blue-100 dark:border-blue-900',
  Dsp: 'bg-emerald-50 text-emerald-800 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-100 dark:border-emerald-900',
  Client:
    'bg-violet-50 text-violet-800 border-violet-200 dark:bg-violet-950/40 dark:text-violet-100 dark:border-violet-900',
  County:
    'bg-amber-50 text-amber-900 border-amber-200 dark:bg-amber-950/40 dark:text-amber-100 dark:border-amber-900'
};

const tagKindPrefix: Record<ChatThreadTagItem['kind'], string> = {
  User: 'User',
  Dsp: 'DSP',
  Client: 'Client',
  County: 'County'
};

function formatTagChipLabel(tag: ChatThreadTagItem): string {
  const prefix = tagKindPrefix[tag.kind];
  return `${prefix}: ${tag.label}`;
}

const headerTagKindOrder: ChatThreadTagItem['kind'][] = [
  'User',
  'Dsp',
  'Client',
  'County'
];

const headerTagKindLabelKey: Record<
  ChatThreadTagItem['kind'],
  'chat.subchatTagFieldUsers' | 'chat.subchatTagFieldDsps' | 'chat.subchatTagFieldClients' | 'chat.subchatTagFieldCounties'
> = {
  User: 'chat.subchatTagFieldUsers',
  Dsp: 'chat.subchatTagFieldDsps',
  Client: 'chat.subchatTagFieldClients',
  County: 'chat.subchatTagFieldCounties'
};

const headerTagPopoverTitleKey: Record<
  ChatThreadTagItem['kind'],
  | 'chat.tagPopoverUsers'
  | 'chat.tagPopoverDsps'
  | 'chat.tagPopoverClients'
  | 'chat.tagPopoverCounties'
> = {
  User: 'chat.tagPopoverUsers',
  Dsp: 'chat.tagPopoverDsps',
  Client: 'chat.tagPopoverClients',
  County: 'chat.tagPopoverCounties'
};

const headerTagItemIcon: Record<ChatThreadTagItem['kind'], IconNameType> = {
  User: 'userRound',
  Dsp: 'userstar',
  Client: 'userRound',
  County: 'search'
};

function ChatHeaderTagKindPill({
  kind,
  items
}: {
  kind: ChatThreadTagItem['kind'];
  items: ChatThreadTagItem[];
}) {
  const { t } = useTranslation('actionCenter');
  const [open, setOpen] = useState(false);
  const [coords, setCoords] = useState<{ top: number; left: number } | null>(
    null
  );
  const triggerRef = useRef<HTMLSpanElement | null>(null);
  const closeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (closeTimerRef.current) clearTimeout(closeTimerRef.current);
    };
  }, []);

  const updateCoords = () => {
    const el = triggerRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    setCoords({
      top: rect.bottom + 8,
      left: rect.left
    });
  };

  useLayoutEffect(() => {
    if (!open) return;
    updateCoords();
    const onReposition = () => updateCoords();
    window.addEventListener('scroll', onReposition, true);
    window.addEventListener('resize', onReposition);
    return () => {
      window.removeEventListener('scroll', onReposition, true);
      window.removeEventListener('resize', onReposition);
    };
  }, [open]);

  const clearCloseTimer = () => {
    if (closeTimerRef.current) {
      clearTimeout(closeTimerRef.current);
      closeTimerRef.current = null;
    }
  };

  const show = () => {
    clearCloseTimer();
    updateCoords();
    setOpen(true);
  };

  const scheduleHide = () => {
    clearCloseTimer();
    closeTimerRef.current = setTimeout(() => {
      setOpen(false);
      closeTimerRef.current = null;
    }, TAG_POPOVER_CLOSE_MS);
  };

  const popover =
    open && coords
      ? createPortal(
          <div
            role="dialog"
            className="fixed z-[120] w-[220px] overflow-hidden rounded-xl border border-peach-200 bg-card text-left shadow-lg dark:border-peach-800/40"
            style={{ top: coords.top, left: coords.left }}
            onMouseEnter={show}
            onMouseLeave={scheduleHide}
          >
            <p className="border-b border-border px-4 pb-2.5 pt-3 text-sm font-semibold text-foreground">
              {t(headerTagPopoverTitleKey[kind])}
            </p>
            <ul className="max-h-[240px] space-y-1 overflow-y-auto px-2 py-2">
              {items.map((tag) => (
                <li
                  key={`${tag.kind}-${tag.id}`}
                  className="flex items-center gap-2.5 rounded-md px-2 py-1.5 text-sm text-foreground"
                >
                  <Icon
                    name={headerTagItemIcon[kind]}
                    className="icon-wrapper h-4 w-4 shrink-0 text-dsp-cta dark:text-dsp-link"
                  />
                  <span className="truncate">{tag.label}</span>
                </li>
              ))}
            </ul>
          </div>,
          document.body
        )
      : null;

  return (
    <>
      <span
        ref={triggerRef}
        tabIndex={0}
        className="inline-flex cursor-default items-center gap-1.5 rounded-full border border-peach-300 bg-peach-50 px-3 py-1 text-xs font-semibold text-foreground dark:border-peach-700/50 dark:bg-peach-900/25"
        aria-expanded={open}
        aria-haspopup="dialog"
        onMouseEnter={show}
        onMouseLeave={scheduleHide}
        onFocus={show}
        onBlur={scheduleHide}
      >
        <Icon
          name="tag"
          className="icon-wrapper h-3.5 w-3.5 shrink-0 text-dsp-cta dark:text-dsp-link"
        />
        {t(headerTagKindLabelKey[kind])}
      </span>
      {popover}
    </>
  );
}

/** Peach kind pills for chat header (reference: Users, DSPs, …). */
export function ChatHeaderTagKindPills({
  tags
}: {
  tags: ChatThreadTagItem[];
}) {
  const kindsWithTags = headerTagKindOrder.filter((kind) =>
    tags.some((tag) => tag.kind === kind)
  );

  if (kindsWithTags.length === 0) return null;

  return (
    <div className="flex flex-wrap items-center gap-2">
      {kindsWithTags.map((kind) => (
        <ChatHeaderTagKindPill
          key={kind}
          kind={kind}
          items={tags.filter((tag) => tag.kind === kind)}
        />
      ))}
    </div>
  );
}

export function ChatSubchatTagChips({ tags }: { tags: ChatThreadTagItem[] }) {
  const { t } = useTranslation('actionCenter');

  if (tags.length === 0) return null;

  const visible = tags.slice(0, VISIBLE_TAG_CHIP_LIMIT);
  const overflow = tags.slice(VISIBLE_TAG_CHIP_LIMIT);
  const overflowLabels = overflow.map(formatTagChipLabel).join(', ');

  return (
    <div className="flex min-w-0 flex-1 flex-wrap items-center gap-1">
      {visible.map((tag) => (
        <span
          key={`${tag.kind}-${tag.id}`}
          className={clsx(
            'inline-flex max-w-[160px] truncate rounded-full border px-2 py-0.5 text-[10px] font-medium',
            tagChipClassByKind[tag.kind]
          )}
          title={formatTagChipLabel(tag)}
        >
          {formatTagChipLabel(tag)}
        </span>
      ))}
      {overflow.length > 0 ? (
        <Tooltip
          placement="top"
          delay={[200, 0]}
          content={<span className="text-xs">{overflowLabels}</span>}
        >
          <span className="cursor-default rounded-full border border-border bg-muted px-2 py-0.5 text-[10px] font-medium text-muted-foreground">
            {t('chat.subchatTagsOverflow', { count: overflow.length })}
          </span>
        </Tooltip>
      ) : null}
    </div>
  );
}

const ChatPeerConversationTabs = ({
  threads,
  activeThreadId,
  onSelectThread,
  variant = 'default'
}: ChatPeerConversationTabsProps) => {
  const { t } = useTranslation('actionCenter');
  const isDsp = variant === 'dsp';

  const options = useMemo((): OptionTypeGlobal[] => {
    return threads.map((thread, index) => ({
      value: thread.id,
      label: directThreadTabLabel(
        thread,
        index,
        (number) => t('chat.conversationTabNumber', { number }),
        t('chat.newSubchatUntitled')
      )
    }));
  }, [t, threads]);

  const selectedOption =
    options.find((opt) => opt.value === activeThreadId) ?? options[0] ?? null;

  const activeTags =
    threads.find((thread) => thread.id === activeThreadId)?.tags ?? [];

  if (threads.length === 0) {
    return null;
  }

  return (
    <div
      className={clsx(
        'flex shrink-0 flex-wrap items-center gap-2 border-b px-3 py-2',
        isDsp
          ? 'border-mediumDarkBorder bg-white dark:border-base200 dark:bg-base400'
          : 'border-border bg-card'
      )}
    >
      <div className="w-full min-w-[160px] max-w-[240px] shrink-0 sm:w-auto">
        <Select
          options={options}
          value={selectedOption}
          onChange={(selected) => {
            const next = selected as OptionTypeGlobal | null;
            if (next?.value && next.value !== activeThreadId) {
              onSelectThread(String(next.value));
            }
          }}
          placeholder={t('chat.subchatDropdownPlaceholder')}
          isSearchable={threads.length > 6}
          aria-label={t('chat.peerConversationTabsAria')}
          className="rounded-lg!"
          parentClassName="!gap-0"
          StylesConfig={actionCenterFilterSelectStyles}
        />
      </div>
      <ChatSubchatTagChips tags={activeTags} />
    </div>
  );
};

export default ChatPeerConversationTabs;
