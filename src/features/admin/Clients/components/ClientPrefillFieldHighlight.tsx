import { type ReactNode } from 'react';

import clsx from 'clsx';
import { useTranslation } from 'react-i18next';

export type ClientPrefillFieldStatus = 'missing' | 'low';

type ClientPrefillFieldHighlightProps = {
  status?: ClientPrefillFieldStatus | null;
  /** Extra hint, e.g. an extracted value that could not be selected. */
  note?: string;
  className?: string;
  children: ReactNode;
};

/**
 * Amber "please verify" frame for fields prefilled from a document where the
 * value was not found or came back with low confidence. Renders children
 * unchanged when there is nothing to flag.
 */
const ClientPrefillFieldHighlight = ({
  status,
  note,
  className,
  children
}: ClientPrefillFieldHighlightProps) => {
  const { t } = useTranslation('clients');
  if (!status) return <>{children}</>;

  return (
    <div
      data-prefill-status={status}
      className={clsx(
        'rounded-xl bg-amber-500/5 p-2 ring-2 ring-amber-400/80',
        className
      )}
    >
      {children}
      <p className="mt-1.5 text-xs font-medium text-amber-700 dark:text-amber-400">
        {status === 'missing'
          ? t('fromDocument.highlight.missing')
          : t('fromDocument.highlight.low')}
        {note ? ` ${note}` : ''}
      </p>
    </div>
  );
};

export default ClientPrefillFieldHighlight;
