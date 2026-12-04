import type { HelpChatMessageDTO } from '@api/types/helpChat.dto';

type PreHandoffFilterOptions = {
  isLiveMode: boolean;
  hasLiveMessages: boolean;
};

/**
 * After live handoff, session `messages` overlap with ticket `liveMessages`:
 * DSP replies are dual-written as USER (with authorUserId), and admin replies
 * are mirrored as STAFF. When the live thread is rendered below the divider,
 * keep only pre-handoff AI history above it.
 */
export function getPreHandoffSessionMessages(
  messages: HelpChatMessageDTO[],
  { isLiveMode, hasLiveMessages }: PreHandoffFilterOptions
): HelpChatMessageDTO[] {
  // Session payloads are not validated; a non-list or null entries must not
  // crash the Help Chat drawer over the page (#1071).
  const list = Array.isArray(messages)
    ? messages.filter(
        (message): message is HelpChatMessageDTO =>
          typeof message === 'object' && message !== null
      )
    : [];

  if (!isLiveMode || !hasLiveMessages) {
    return list;
  }

  return list.filter((message) => {
    if (message.role === 'STAFF') {
      return false;
    }

    // Live-mode DSP replies set authorUserId; AI-mode USER messages do not.
    if (message.role === 'USER' && message.authorUserId) {
      return false;
    }

    return true;
  });
}
