import { clsx } from 'clsx';

import { sanitizeAiSuggestionHtml } from '@/helper/htmlContent';

interface SanitizedHtmlProps {
  html: string;
  className?: string;
}

export const SanitizedHtml = ({ html, className }: SanitizedHtmlProps) => {
  const sanitized = sanitizeAiSuggestionHtml(html);

  if (!sanitized) {
    return null;
  }

  return (
    <div
      className={clsx(
        '[&_p]:mb-2 [&_p:last-child]:mb-0 [&_strong]:font-semibold [&_b]:font-semibold [&_em]:italic [&_i]:italic [&_ul]:list-disc [&_ul]:pl-5 [&_ol]:list-decimal [&_ol]:pl-5',
        className
      )}
      dangerouslySetInnerHTML={{ __html: sanitized }}
    />
  );
};
