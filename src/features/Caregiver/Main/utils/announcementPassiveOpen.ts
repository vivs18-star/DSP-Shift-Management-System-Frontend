import type { AnnouncementMyDTO } from '@api/types/announcement.dto';

/** Passive scroll-open is skipped when explicit acknowledgement is required. */
export function shouldAutoMarkAnnouncementOpened(
  announcement: Pick<
    AnnouncementMyDTO,
    'requireAcknowledgement' | 'openedAt' | 'acknowledgedAt'
  >
): boolean {
  if (announcement.requireAcknowledgement) return false;
  if (announcement.openedAt || announcement.acknowledgedAt) return false;
  return true;
}
