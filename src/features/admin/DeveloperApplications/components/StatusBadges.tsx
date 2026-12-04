import { clsx } from 'clsx';
import { useTranslation } from 'react-i18next';

import { getCredentialStatusKey } from '../utils';

import type {
  DeveloperApplicationCredential,
  DeveloperApplicationStatus
} from '@api/types/developerApplications.dto';

const BADGE_BASE =
  'inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium whitespace-nowrap';

const TONE_STYLES = {
  positive: 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-300',
  neutral: 'bg-muted text-muted-foreground',
  negative: 'bg-red-500/10 text-red-700 dark:text-red-300'
} as const;

const DOT_STYLES = {
  positive: 'bg-emerald-500',
  neutral: 'bg-muted-foreground',
  negative: 'bg-red-500'
} as const;

type Tone = keyof typeof TONE_STYLES;

const Badge = ({ tone, label }: { tone: Tone; label: string }) => (
  <span className={clsx(BADGE_BASE, TONE_STYLES[tone])}>
    <span
      aria-hidden
      className={clsx('h-1.5 w-1.5 shrink-0 rounded-full', DOT_STYLES[tone])}
    />
    {label}
  </span>
);

export const ApplicationStatusBadge = ({
  status
}: {
  status: DeveloperApplicationStatus;
}) => {
  const { t } = useTranslation('developerApplications');
  return (
    <Badge
      tone={status === 'ACTIVE' ? 'positive' : 'neutral'}
      label={t(`statuses.${status}`, { defaultValue: status })}
    />
  );
};

export const CredentialStatusBadge = ({
  credential
}: {
  credential: Pick<
    DeveloperApplicationCredential,
    'status' | 'revokedReason'
  > | null;
}) => {
  const { t } = useTranslation('developerApplications');
  if (!credential) {
    return <Badge tone="neutral" label={t('credentialStatuses.none')} />;
  }
  const key = getCredentialStatusKey(credential);
  const tone: Tone =
    key === 'active' ? 'positive' : key === 'rotated' ? 'neutral' : 'negative';
  return <Badge tone={tone} label={t(`credentialStatuses.${key}`)} />;
};
