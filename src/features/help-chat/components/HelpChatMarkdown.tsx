import type { ReactNode } from 'react';

import Icon from '@lib/Common/Icon';
import { useTranslation } from 'react-i18next';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';

import { normalizeMarkdownContent } from '../utils/markdownContent';
import { resolveTrainingNavigation } from '../utils/trainingLink';

type HelpChatMarkdownProps = {
  content: string;
  /**
   * `chat` flattens headings so they read well inside narrow bubbles.
   * `document` keeps them as real headings for wider panels.
   */
  variant?: 'chat' | 'document';
  /**
   * When provided, training links open in-app instead of a new tab. Omitted by
   * read-only views such as the admin ticket transcript.
   */
  onInternalNavigate?: (path: string) => void;
};

const helpChatLinkClassName =
  'mt-1 inline-flex max-w-full items-center gap-1 rounded-lg border border-dsp-link/35 bg-dsp-link/10 px-3 py-1.5 text-sm font-semibold text-dsp-link underline-offset-2 transition hover:bg-dsp-link/15 hover:underline break-words';

const HelpChatMarkdown = ({
  content,
  variant = 'chat',
  onInternalNavigate
}: HelpChatMarkdownProps) => {
  const { t } = useTranslation('helpChat');
  const headingComponents =
    variant === 'document'
      ? {
          h1: ({ children }: { children?: ReactNode }) => (
            <h3 className="mb-2 mt-4 text-base font-semibold first:mt-0">
              {children}
            </h3>
          ),
          h2: ({ children }: { children?: ReactNode }) => (
            <h4 className="mb-2 mt-4 text-sm font-semibold uppercase tracking-wide first:mt-0">
              {children}
            </h4>
          ),
          h3: ({ children }: { children?: ReactNode }) => (
            <h4 className="mb-2 mt-4 text-sm font-semibold uppercase tracking-wide first:mt-0">
              {children}
            </h4>
          )
        }
      : {
          h1: ({ children }: { children?: ReactNode }) => (
            <p className="mb-2 text-base font-semibold last:mb-0">{children}</p>
          ),
          h2: ({ children }: { children?: ReactNode }) => (
            <p className="mb-2 text-sm font-semibold last:mb-0">{children}</p>
          ),
          h3: ({ children }: { children?: ReactNode }) => (
            <p className="mb-2 text-sm font-semibold last:mb-0">{children}</p>
          )
        };

  return (
    <ReactMarkdown
      remarkPlugins={[remarkGfm]}
      components={{
        ...headingComponents,
        p: ({ children }) => (
          <p className="mb-2 last:mb-0 leading-relaxed">{children}</p>
        ),
        strong: ({ children }) => (
          <strong className="font-semibold">{children}</strong>
        ),
        em: ({ children }) => <em className="italic">{children}</em>,
        ul: ({ children }) => (
          <ul className="mb-2 list-disc space-y-1 pl-4 last:mb-0">
            {children}
          </ul>
        ),
        ol: ({ children }) => (
          <ol className="mb-2 list-decimal space-y-1 pl-4 last:mb-0">
            {children}
          </ol>
        ),
        li: ({ children }) => <li className="leading-relaxed">{children}</li>,
        a: ({ href, children }) => {
          const trainingPath = onInternalNavigate
            ? resolveTrainingNavigation(href)
            : null;

          if (trainingPath && onInternalNavigate) {
            return (
              <button
                type="button"
                onClick={() => onInternalNavigate(trainingPath)}
                className={`${helpChatLinkClassName} cursor-pointer`}
              >
                <Icon name="graduationcap" className="h-4 w-4 shrink-0" />
                {t('openDspTraining')}
              </button>
            );
          }

          return (
            <a
              href={href}
              target="_blank"
              rel="noopener noreferrer"
              className={helpChatLinkClassName}
            >
              {children}
            </a>
          );
        },
        code: ({ children, className }) => {
          const isBlock = Boolean(className);

          if (isBlock) {
            return (
              <code className="my-2 block overflow-x-auto rounded-lg bg-black/5 px-3 py-2 text-xs">
                {children}
              </code>
            );
          }

          return (
            <code className="rounded bg-black/5 px-1 py-0.5 text-xs">
              {children}
            </code>
          );
        },
        pre: ({ children }) => (
          <pre className="my-2 overflow-x-auto last:mb-0">{children}</pre>
        ),
        blockquote: ({ children }) => (
          <blockquote className="mb-2 border-l-2 border-border pl-3 last:mb-0">
            {children}
          </blockquote>
        )
      }}
    >
      {normalizeMarkdownContent(content)}
    </ReactMarkdown>
  );
};

export default HelpChatMarkdown;
