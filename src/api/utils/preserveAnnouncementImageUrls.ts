const SIGNED_URL_REUSE_BUFFER_MS = 60_000;

type AnnouncementImageRow = {
  id?: string;
  imageFileId?: string | null;
  imageUrl?: string | null;
};

/**
 * Presigned announcement image URLs include a fresh signature on every list
 * response. Reuse the URL already on screen while it is still valid so a
 * reaction refetch does not make the browser download the same picture again.
 */
export function preserveAnnouncementImageUrls(
  previous: unknown,
  next: unknown,
  now = Date.now()
): unknown {
  if (!Array.isArray(previous) || !Array.isArray(next)) return next;

  const previousById = new Map<string, AnnouncementImageRow>();
  for (const row of previous) {
    if (isAnnouncementImageRow(row) && row.id) {
      previousById.set(row.id, row);
    }
  }

  return next.map((row) => {
    if (!isAnnouncementImageRow(row) || !row.id) return row;
    const prior = previousById.get(row.id);
    const priorUrl = prior?.imageUrl;
    if (!priorUrl || !row.imageUrl) return row;
    if ((prior?.imageFileId ?? null) !== (row.imageFileId ?? null)) return row;
    if (priorUrl === row.imageUrl) return row;
    if (!presignedUrlStillValid(priorUrl, now)) return row;
    return { ...row, imageUrl: priorUrl };
  });
}

function isAnnouncementImageRow(value: unknown): value is AnnouncementImageRow {
  return Boolean(value) && typeof value === 'object';
}

/** True when a SigV4 (or legacy Expires) URL will still load after `buffer`. */
export function presignedUrlStillValid(
  url: string,
  now = Date.now(),
  bufferMs = SIGNED_URL_REUSE_BUFFER_MS
): boolean {
  const expiresAt = presignedUrlExpiresAt(url);
  if (expiresAt == null) return false;
  return expiresAt - now > bufferMs;
}

/** When a SigV4 (or legacy Expires) URL stops loading, or `null` if unsigned. */
export function presignedUrlExpiresAt(url: string): number | null {
  let params: URLSearchParams;
  try {
    params = new URL(url, 'http://local.invalid').searchParams;
  } catch {
    return null;
  }

  const expiresSeconds = Number(params.get('X-Amz-Expires'));
  const amzDate = params.get('X-Amz-Date');
  if (Number.isFinite(expiresSeconds) && expiresSeconds > 0 && amzDate) {
    const signedAt = parseAmzDate(amzDate);
    if (signedAt != null) return signedAt + expiresSeconds * 1000;
  }

  const legacyExpires = params.get('Expires');
  if (legacyExpires && /^\d+$/.test(legacyExpires)) {
    const value = Number(legacyExpires);
    return value < 1e12 ? value * 1000 : value;
  }

  return null;
}

function parseAmzDate(value: string): number | null {
  const match = /^(\d{4})(\d{2})(\d{2})T(\d{2})(\d{2})(\d{2})Z$/.exec(value);
  if (!match) return null;
  return Date.UTC(
    Number(match[1]),
    Number(match[2]) - 1,
    Number(match[3]),
    Number(match[4]),
    Number(match[5]),
    Number(match[6])
  );
}
