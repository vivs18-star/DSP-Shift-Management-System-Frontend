export type AnnouncementStatus = 'ACTIVE' | 'EXPIRED';

/** Resolve API ISO or form datetime-local value for status checks. */
export function normalizeAnnouncementExpiresAt(
  expiresAt?: string | null
): Date | null {
  if (!expiresAt || typeof expiresAt !== 'string') return null;
  const trimmed = expiresAt.trim();
  if (!trimmed) return null;

  const parsed = new Date(trimmed);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

export function getAnnouncementStatus(
  expiresAt?: string | null,
  now = Date.now()
): AnnouncementStatus {
  const parsed = normalizeAnnouncementExpiresAt(expiresAt);
  if (!parsed) return 'ACTIVE';
  return parsed.getTime() <= now ? 'EXPIRED' : 'ACTIVE';
}
