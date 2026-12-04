/**
 * Where the training video player gets its picture from.
 *
 * A training video can be an uploaded file (signed `mediaUrl` / media `url`)
 * or an external link (`externalUrl`). A `<video>` element can only play a
 * file: given a YouTube or Vimeo page it never loads, and the player sits
 * there without a frame or a duration (#1054). Those links are played through
 * the provider's embed player instead.
 */
export type TrainingVideoSource =
  | { kind: 'file'; url: string }
  | { kind: 'embed'; url: string; embedUrl: string };

const YOUTUBE_ID = /^[\w-]{6,20}$/;
const VIMEO_ID = /^\d{4,15}$/;

/** Embed player URL for a YouTube / Vimeo page link, or null. */
export function toVideoEmbedUrl(raw: string): string | null {
  let parsed: URL;
  try {
    parsed = new URL(raw);
  } catch {
    return null;
  }
  const host = parsed.hostname.toLowerCase().replace(/^(www\.|m\.)/, '');
  const segments = parsed.pathname.split('/').filter(Boolean);

  if (host === 'youtu.be') {
    const id = segments[0];
    return id && YOUTUBE_ID.test(id)
      ? `https://www.youtube.com/embed/${id}`
      : null;
  }
  if (host === 'youtube.com' || host === 'youtube-nocookie.com') {
    let id: string | null | undefined = null;
    if (segments[0] === 'watch') id = parsed.searchParams.get('v');
    else if (['embed', 'shorts', 'live', 'v'].includes(segments[0] ?? '')) {
      id = segments[1];
    }
    return id && YOUTUBE_ID.test(id)
      ? `https://www.youtube.com/embed/${id}`
      : null;
  }
  if (host === 'player.vimeo.com') {
    const id = segments[0] === 'video' ? segments[1] : undefined;
    return id && VIMEO_ID.test(id)
      ? `https://player.vimeo.com/video/${id}`
      : null;
  }
  if (host === 'vimeo.com') {
    const id = [...segments].reverse().find((part) => VIMEO_ID.test(part));
    return id ? `https://player.vimeo.com/video/${id}` : null;
  }
  return null;
}

/**
 * Distinct playable sources in order of preference. The player starts with
 * the first one and moves on to the next when the browser cannot load it.
 */
export function trainingVideoSources(
  candidates: Array<string | null | undefined>
): TrainingVideoSource[] {
  const seen = new Set<string>();
  const sources: TrainingVideoSource[] = [];
  for (const candidate of candidates) {
    const url = typeof candidate === 'string' ? candidate.trim() : '';
    if (!url || seen.has(url)) continue;
    seen.add(url);
    const embedUrl = toVideoEmbedUrl(url);
    sources.push(
      embedUrl ? { kind: 'embed', url, embedUrl } : { kind: 'file', url }
    );
  }
  return sources;
}
