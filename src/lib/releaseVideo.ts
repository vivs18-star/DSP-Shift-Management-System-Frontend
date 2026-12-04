const YOUTUBE_HOSTS = new Set([
  'youtube.com',
  'www.youtube.com',
  'm.youtube.com',
  'youtu.be',
  'youtube-nocookie.com',
  'www.youtube-nocookie.com'
]);

const VIMEO_HOSTS = new Set(['vimeo.com', 'www.vimeo.com', 'player.vimeo.com']);

const SCRIBE_HOSTS = new Set(['scribehow.com', 'www.scribehow.com']);

/** Scribe embed options we pass through; anything else is dropped. */
const SCRIBE_ALLOWED_PARAMS = new Set(['removeLogo', 'as', 'skipIntro']);

export type VideoEmbedProvider = 'youtube' | 'vimeo' | 'scribe';

export type VideoEmbed = {
  url: string;
  provider: VideoEmbedProvider;
};

function extractIframeSrc(value: string): string | null {
  const match = value.match(
    /<iframe\b[^>]*\bsrc\s*=\s*(?:"([^"]+)"|'([^']+)')[^>]*>/i
  );
  return match?.[1] ?? match?.[2] ?? null;
}

function safeVideoId(value: string | null | undefined): string | null {
  const id = value?.trim();
  return id && /^[A-Za-z0-9_-]+$/.test(id) ? id : null;
}

/**
 * Converts a YouTube/Vimeo/Scribe URL or iframe snippet to a trusted embed URL.
 * The supplied HTML is never rendered; only its validated `src` is used.
 */
export function toTrustedVideoEmbed(value: string): VideoEmbed | null {
  const trimmed = value.trim();
  if (!trimmed) return null;

  const candidate = trimmed.startsWith('<')
    ? extractIframeSrc(trimmed)
    : trimmed;
  if (!candidate) return null;

  try {
    const parsed = new URL(candidate);
    if (parsed.protocol !== 'https:') return null;

    const hostname = parsed.hostname.toLowerCase();
    const segments = parsed.pathname.split('/').filter(Boolean);

    if (YOUTUBE_HOSTS.has(hostname)) {
      const id =
        hostname === 'youtu.be'
          ? safeVideoId(segments[0])
          : safeVideoId(
              parsed.searchParams.get('v') ??
                (['embed', 'shorts'].includes(segments[0]) ? segments[1] : null)
            );
      return id
        ? { url: `https://www.youtube.com/embed/${id}`, provider: 'youtube' }
        : null;
    }

    if (VIMEO_HOSTS.has(hostname)) {
      const id = safeVideoId(
        segments[0] === 'video' ? segments[1] : segments[0]
      );
      return id
        ? { url: `https://player.vimeo.com/video/${id}`, provider: 'vimeo' }
        : null;
    }

    if (SCRIBE_HOSTS.has(hostname)) {
      // Both the shared and embed URLs carry the same trailing slug.
      const slug = ['embed', 'shared'].includes(segments[0])
        ? safeVideoId(segments[1])
        : null;
      if (!slug) return null;

      const url = new URL(`https://scribehow.com/embed/${slug}`);
      parsed.searchParams.forEach((paramValue, key) => {
        if (!SCRIBE_ALLOWED_PARAMS.has(key)) return;
        // Copy-pasted embed codes often carry a stray encoded quote on the last param.
        const cleaned = paramValue.replace(/["']/g, '');
        if (/^[A-Za-z0-9_-]+$/.test(cleaned)) {
          url.searchParams.set(key, cleaned);
        }
      });
      return { url: url.toString(), provider: 'scribe' };
    }
  } catch {
    return null;
  }

  return null;
}

export function toTrustedVideoEmbedUrl(value: string): string | null {
  return toTrustedVideoEmbed(value)?.url ?? null;
}
