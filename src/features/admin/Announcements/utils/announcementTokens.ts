import {
  ANNOUNCEMENT_REACTION_EMOJI_DISPLAY,
  type AnnouncementPriority,
  type AnnouncementReactionEmoji
} from '@api/types/announcement.dto';

/** Normal = green, Medium = yellow, Important = red — per issue2.md. */
export const ANNOUNCEMENT_PRIORITY_TITLE_CLASS: Record<
  AnnouncementPriority,
  string
> = {
  NORMAL: 'text-green-600 dark:text-green-400',
  MEDIUM: 'text-yellow-600 dark:text-yellow-400',
  IMPORTANT: 'text-red-600 dark:text-red-400'
};

export const ANNOUNCEMENT_PRIORITY_PILL_CLASS: Record<
  AnnouncementPriority,
  string
> = {
  NORMAL:
    'bg-green-500/10 text-green-700 dark:text-green-400 border border-green-500/40',
  MEDIUM:
    'bg-orange-500/10 text-orange-700 dark:text-orange-400 border border-orange-500/40',
  IMPORTANT:
    'bg-rose-500/10 text-rose-700 dark:text-rose-400 border border-rose-500/40'
};

export const ANNOUNCEMENT_PRIORITY_OPTIONS: {
  label: string;
  value: AnnouncementPriority;
}[] = [
  { label: 'Normal', value: 'NORMAL' },
  { label: 'Medium', value: 'MEDIUM' },
  { label: 'Important', value: 'IMPORTANT' }
];

export const getAnnouncementReactionEmoji = (
  emoji: AnnouncementReactionEmoji
): string => ANNOUNCEMENT_REACTION_EMOJI_DISPLAY[emoji] ?? '';

export const formatAnnouncementAudience = (announcement: {
  targetAllUsers: boolean;
  userCount?: number;
  roleCount?: number;
  groupCount?: number;
}): string => {
  if (announcement.targetAllUsers) return 'All users (org-wide)';
  const parts: string[] = [];
  if (announcement.userCount) parts.push(`${announcement.userCount} user(s)`);
  if (announcement.roleCount) parts.push(`${announcement.roleCount} role(s)`);
  if (announcement.groupCount)
    parts.push(`${announcement.groupCount} group(s)`);
  return parts.length > 0 ? parts.join(', ') : 'No audience selected';
};
