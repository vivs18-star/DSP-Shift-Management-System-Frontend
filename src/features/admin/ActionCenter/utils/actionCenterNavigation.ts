import type { ChatThreadResponse } from '@/api/chat';

/** Router state for opening a chat thread when navigating to Action Center / Messages. */
export type ActionCenterNavigationState = {
  openChat?: ChatThreadResponse;
};
