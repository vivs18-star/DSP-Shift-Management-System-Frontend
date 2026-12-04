import { format } from 'date-fns';

import type { ReleaseDTO } from '@api/types/release-update.dto';

/** Stable reference so query defaults never retrigger effects. */
export const EMPTY_RELEASES: ReleaseDTO[] = [];

export function formatReleaseDate(iso: string): string {
  try {
    return format(new Date(iso), 'MMM d, yyyy');
  } catch {
    return iso;
  }
}

const CATEGORY_BADGE_CLASSES: Record<string, string> = {
  'New Feature':
    'bg-emerald-100 text-emerald-800 border-emerald-200/50 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-800/30',
  Enhancement:
    'bg-sky-100 text-sky-800 border-sky-200/50 dark:bg-sky-950/40 dark:text-sky-300 dark:border-sky-800/30',
  'Bug Fix':
    'bg-amber-100 text-amber-800 border-amber-200/50 dark:bg-amber-950/40 dark:text-amber-300 dark:border-amber-800/30',
  'Important Update':
    'bg-rose-100 text-rose-800 border-rose-200/50 dark:bg-rose-950/40 dark:text-rose-300 dark:border-rose-800/30'
};

const FALLBACK_BADGE_CLASS =
  'bg-muted text-muted-foreground border-border dark:bg-muted/40';

export const categoryBadgeClass = (category: string): string =>
  CATEGORY_BADGE_CLASSES[category] ?? FALLBACK_BADGE_CLASS;

/** Category filter chips on the What's New page, in the order they are shown. */
export const RELEASE_CATEGORIES = [
  'New Feature',
  'Enhancement',
  'Bug Fix',
  'Important Update'
] as const;
