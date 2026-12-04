import DOMPurify from 'dompurify';

const AI_SUGGESTION_ALLOWED_TAGS = [
  'p',
  'br',
  'strong',
  'em',
  'b',
  'i',
  'ul',
  'ol',
  'li'
];

/** Sanitize AI-generated HTML for safe rendering in the UI. */
export function sanitizeAiSuggestionHtml(html: string): string {
  if (!html?.trim()) return '';

  return DOMPurify.sanitize(html, {
    ALLOWED_TAGS: AI_SUGGESTION_ALLOWED_TAGS,
    ALLOWED_ATTR: []
  });
}

/** Strip HTML tags for plain-text contexts (e.g. edit prompts). */
export function htmlToPlainText(html: string): string {
  if (!html?.trim()) return '';

  if (typeof document === 'undefined') {
    return html
      .replace(/<br\s*\/?>/gi, '\n')
      .replace(/<\/p>/gi, '\n')
      .replace(/<[^>]+>/g, '')
      .replace(/\s+/g, ' ')
      .trim();
  }

  const doc = new DOMParser().parseFromString(html, 'text/html');
  return doc.body.textContent?.replace(/\s+/g, ' ').trim() ?? '';
}
