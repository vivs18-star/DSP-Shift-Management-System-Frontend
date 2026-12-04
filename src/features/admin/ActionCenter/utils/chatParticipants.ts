import type { ChatParticipantResponse, ChatThreadResponse } from '@/api/chat';
import { formatRoleDisplayName } from '@/helper/roleDisplayName';
import i18n from '@/i18n';

function tActionCenter(key: string, options?: Record<string, unknown>) {
  return i18n.t(key, { ns: 'actionCenter', ...options });
}

export function isRoomThread(threadType: string | undefined): boolean {
  const t = (threadType ?? '').toLowerCase();
  return t === 'room' || t === 'group';
}

/** Room thread, or 3+ participants when thread type was stored incorrectly. */
export function isGroupLikeThread(chat: ChatThreadResponse): boolean {
  if (isRoomThread(chat.threadType)) return true;
  return (chat.participants?.length ?? 0) >= 3;
}

export function buildChatSearchHaystack(
  chat: ChatThreadResponse,
  currentUserId?: string
): string {
  const parts: string[] = [];

  if (isGroupLikeThread(chat)) {
    const roomTitle = (chat.title ?? '').trim();
    if (roomTitle) parts.push(roomTitle);

    for (const participant of counterpartyParticipants(
      chat.participants,
      currentUserId
    )) {
      const name = participantDisplayName(participant);
      if (name) parts.push(name);
      const email = participant.user?.email?.trim();
      if (email) parts.push(email);
    }
  } else {
    parts.push(directParticipantName(chat, currentUserId));

    for (const participant of counterpartyParticipants(
      chat.participants,
      currentUserId
    )) {
      const name = participantDisplayName(participant);
      if (name) parts.push(name);
      const email = participant.user?.email?.trim();
      if (email) parts.push(email);
    }
  }

  const preview = (chat.lastMessagePreview ?? '').trim();
  if (preview) parts.push(preview);

  return parts.join(' ').toLowerCase();
}

export function participantDisplayName(
  p: ChatParticipantResponse | undefined
): string {
  if (!p?.user) return '';
  const full = `${p.user.firstName ?? ''} ${p.user.lastName ?? ''}`.trim();
  if (full) return full;
  const email = p.user.email?.trim();
  if (email) return email;
  return '';
}

export function participantRole(
  p: ChatParticipantResponse | undefined
): string {
  if (!p?.user) return tActionCenter('messageCard.user');
  return (
    formatRoleDisplayName(p.user.role?.name, p.user.role?.slug) ||
    tActionCenter('messageCard.user')
  );
}

/** Other participants in a direct thread — excludes the signed-in user. */
export function counterpartyParticipants(
  participants: ChatParticipantResponse[] | undefined,
  currentUserId: string | undefined
): ChatParticipantResponse[] {
  const uid = currentUserId?.trim();
  if (!uid) return [];
  return (participants ?? []).filter((p) => p.userId !== uid);
}

export function directParticipantName(
  chat: ChatThreadResponse,
  currentUserId: string | undefined
): string {
  if (isRoomThread(chat.threadType)) {
    const title = (chat.title ?? '').trim();
    return title || tActionCenter('messageCard.groupChat');
  }
  for (const p of counterpartyParticipants(chat.participants, currentUserId)) {
    const n = participantDisplayName(p);
    if (n) return n;
  }
  return tActionCenter('messageCard.user');
}

export function directParticipantRole(
  chat: ChatThreadResponse,
  currentUserId: string | undefined
): string {
  if (isRoomThread(chat.threadType)) return tActionCenter('messageCard.group');
  for (const p of counterpartyParticipants(chat.participants, currentUserId)) {
    const slug = p.user?.role?.slug?.trim().toUpperCase();
    if (slug && i18n.exists(`chat.roles.${slug}`, { ns: 'actionCenter' })) {
      return tActionCenter(`chat.roles.${slug}`);
    }
    const roleName = formatRoleDisplayName(
      p.user?.role?.name,
      p.user?.role?.slug
    );
    if (roleName) {
      const slugKey = p.user?.role?.slug?.trim().toUpperCase();
      if (
        slugKey &&
        i18n.exists(`chat.roles.${slugKey}`, { ns: 'actionCenter' })
      ) {
        return tActionCenter(`chat.roles.${slugKey}`);
      }
      const nameKey = roleName.toUpperCase().replace(/\s+/g, '_');
      if (i18n.exists(`chat.roles.${nameKey}`, { ns: 'actionCenter' })) {
        return tActionCenter(`chat.roles.${nameKey}`);
      }
      return roleName;
    }
  }
  return tActionCenter('messageCard.user');
}

export function directParticipantHeadingName(
  chat: ChatThreadResponse,
  currentUserId: string | undefined
): string {
  if (isRoomThread(chat.threadType)) {
    const title = (chat.title ?? '').trim();
    return title || tActionCenter('messageCard.groupChat');
  }
  for (const p of counterpartyParticipants(chat.participants, currentUserId)) {
    const n = participantDisplayName(p);
    if (n) return n;
  }
  return tActionCenter('messageCard.user');
}

export function hasUnreadInboundMessage(
  chat: ChatThreadResponse,
  currentUserId: string | undefined
): boolean {
  return getUnreadMessageCount(chat, currentUserId) > 0;
}

/** Prefer API `unreadCount`; fall back to last-message heuristic when missing. */
export function getUnreadMessageCount(
  chat: ChatThreadResponse,
  currentUserId: string | undefined
): number {
  if (!currentUserId) return 0;

  if (typeof chat.unreadCount === 'number' && chat.unreadCount >= 0) {
    return chat.unreadCount;
  }

  if (!chat.lastMessageSenderId || chat.lastMessageSenderId === currentUserId) {
    return 0;
  }

  const lastAt = chat.lastMessageAt
    ? new Date(chat.lastMessageAt).getTime()
    : 0;
  if (!lastAt) return 0;

  const me = chat.participants?.find((p) => p.userId === currentUserId);
  const readAt = me?.lastReadAt ? new Date(me.lastReadAt).getTime() : 0;

  return !readAt || lastAt > readAt ? 1 : 0;
}

export function resolveChatListHeading(
  chat: ChatThreadResponse,
  currentUserId: string | undefined
): string {
  if (isRoomThread(chat.threadType)) {
    return directParticipantHeadingName(chat, currentUserId);
  }

  const name = directParticipantHeadingName(chat, currentUserId);

  if (hasUnreadInboundMessage(chat, currentUserId)) {
    return tActionCenter('messageCard.newMessageFrom', { name });
  }
  return name;
}

/** Split a group subject/title into first/last parts for avatar initials (e.g. "Test Group" → TG). */
export function splitSubjectForInitials(subject: string): {
  firstName: string;
  lastName: string;
} {
  const trimmed = subject.trim();
  if (!trimmed) {
    return {
      firstName: tActionCenter('messageCard.group'),
      lastName: tActionCenter('messageCard.badge')
    };
  }
  const parts = trimmed.split(/\s+/).filter(Boolean);
  const firstName = parts[0] ?? '';
  const lastName = parts.slice(1).join(' ');
  return { firstName, lastName };
}

/** Avatar name parts for conversation list / headers — group uses subject, direct uses counterparty. */
export function getChatListAvatarNames(
  chat: ChatThreadResponse,
  currentUserId: string | undefined
): { firstName: string; lastName: string } {
  if (isRoomThread(chat.threadType)) {
    const title =
      (chat.title ?? '').trim() || tActionCenter('messageCard.groupChat');
    return splitSubjectForInitials(title);
  }

  const p = counterpartyParticipants(chat.participants, currentUserId)[0];
  if (p) {
    return {
      firstName: p.user?.firstName ?? '',
      lastName: p.user?.lastName ?? ''
    };
  }

  return { firstName: '', lastName: '' };
}

export function countUnreadChatThreads(
  chats: ChatThreadResponse[],
  currentUserId: string | undefined
): number {
  if (!currentUserId) return 0;
  return chats.filter((chat) => hasUnreadInboundMessage(chat, currentUserId))
    .length;
}

export function chatMatchesSearch(
  chat: ChatThreadResponse,
  search: string,
  currentUserId?: string
): boolean {
  const needle = search.trim().toLowerCase();
  if (!needle) return true;
  return buildChatSearchHaystack(chat, currentUserId).includes(needle);
}
