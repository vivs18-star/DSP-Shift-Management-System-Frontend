const stripInlineHtml = (value: string): string =>
  value.replace(/<[^>]+>/g, '').trim();

const htmlAnchorsToMarkdown = (content: string): string =>
  content.replace(
    /<a\b[^>]*\bhref=(["'])(.*?)\1[^>]*>([\s\S]*?)<\/a>/gi,
    (_match, _quote, href: string, label: string) =>
      `[${stripInlineHtml(label)}](${href.trim()})`
  );

/** Plain text for a React child; objects from the API would throw (#1071). */
export const toMessageText = (value: unknown): string => {
  if (typeof value === 'string') return value;
  if (typeof value === 'number' || typeof value === 'boolean') {
    return String(value);
  }
  return '';
};

/**
 * Prepares Help Chat / ticket text for markdown rendering. Content can arrive
 * null or non-string from the API; that must never throw during render and
 * take the ticket detail page down (#1071).
 */
export const normalizeMarkdownContent = (content: unknown): string => {
  const text =
    typeof content === 'string'
      ? content
      : content == null
        ? ''
        : String(content);
  return htmlAnchorsToMarkdown(
    text.replace(/\\"/g, '"').replace(/\\n/g, '\n')
  ).trim();
};
