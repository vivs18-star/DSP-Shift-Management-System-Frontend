import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';

type Props = {
  content: string;
  className?: string;
};

/**
 * Renders trusted-author markdown (release notes, announcements) as formatted
 * text. Raw HTML is intentionally not enabled — `react-markdown` escapes it
 * unless `rehype-raw` is added, which keeps authored content free of injected
 * scripts or iframes.
 */
const MarkdownText: React.FC<Props> = ({ content, className }) => (
  <div className={className}>
    <ReactMarkdown
      remarkPlugins={[remarkGfm]}
      components={{
        p: ({ children }) => (
          <p className="mb-2 leading-relaxed last:mb-0">{children}</p>
        ),
        h1: ({ children }) => (
          <p className="mb-1.5 mt-3 font-semibold text-foreground first:mt-0">
            {children}
          </p>
        ),
        h2: ({ children }) => (
          <p className="mb-1.5 mt-3 font-semibold text-foreground first:mt-0">
            {children}
          </p>
        ),
        h3: ({ children }) => (
          <p className="mb-1.5 mt-3 font-semibold text-foreground first:mt-0">
            {children}
          </p>
        ),
        strong: ({ children }) => (
          <strong className="font-semibold text-foreground">{children}</strong>
        ),
        em: ({ children }) => <em className="italic">{children}</em>,
        ul: ({ children }) => (
          <ul className="mb-2 list-disc space-y-1 pl-5 last:mb-0">
            {children}
          </ul>
        ),
        ol: ({ children }) => (
          <ol className="mb-2 list-decimal space-y-1 pl-5 last:mb-0">
            {children}
          </ol>
        ),
        li: ({ children }) => <li className="leading-relaxed">{children}</li>,
        a: ({ href, children }) => (
          <a
            href={href}
            target="_blank"
            rel="noopener noreferrer"
            className="font-medium text-primary underline underline-offset-2"
          >
            {children}
          </a>
        ),
        code: ({ children, className: codeClassName }) =>
          codeClassName ? (
            <code className="my-2 block overflow-x-auto rounded-lg bg-muted px-3 py-2 text-xs">
              {children}
            </code>
          ) : (
            <code className="rounded bg-muted px-1 py-0.5 text-xs">
              {children}
            </code>
          ),
        pre: ({ children }) => (
          <pre className="my-2 overflow-x-auto last:mb-0">{children}</pre>
        ),
        blockquote: ({ children }) => (
          <blockquote className="mb-2 border-l-2 border-border pl-3 last:mb-0">
            {children}
          </blockquote>
        ),
        hr: () => <hr className="my-3 border-border" />,
        table: ({ children }) => (
          <div className="mb-2 overflow-x-auto last:mb-0">
            <table className="w-full border-collapse text-left">
              {children}
            </table>
          </div>
        ),
        th: ({ children }) => (
          <th className="border border-border px-2 py-1 font-semibold">
            {children}
          </th>
        ),
        td: ({ children }) => (
          <td className="border border-border px-2 py-1">{children}</td>
        )
      }}
    >
      {content}
    </ReactMarkdown>
  </div>
);

export default MarkdownText;
