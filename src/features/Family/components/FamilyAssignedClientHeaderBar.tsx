import { useMemo } from 'react';

import { useFamilyPortalContext } from '@api/familyPortal';
import { isFamilyPortalRole } from '@api/types/user.dto';
import { currentUser } from '@redux/ducks/user';
import { useAppSelector } from '@redux/hooks';
import { isAxiosError } from 'axios';
import clsx from 'clsx';
import { useTranslation } from 'react-i18next';

type FamilyAssignedClientHeaderBarProps = {
  compact?: boolean;
  /** Badge in the header bar, or single line under the user name in the profile chip. */
  variant?: 'badge' | 'profileLine';
};

type AssignedClientDisplayState =
  | 'loading'
  | 'assigned'
  | 'notAssigned'
  | 'loadFailed';

function useFamilyAssignedClientDisplay(enabled: boolean) {
  const { data, isLoading, isError, error } = useFamilyPortalContext(enabled);
  const clientName = data?.clientName?.trim();

  const displayState = useMemo((): AssignedClientDisplayState => {
    if (isLoading) {
      return 'loading';
    }
    if (clientName) {
      return 'assigned';
    }
    if (isError) {
      const isNotAssigned =
        isAxiosError(error) && error.response?.status === 404;
      return isNotAssigned ? 'notAssigned' : 'loadFailed';
    }
    return 'notAssigned';
  }, [clientName, error, isError, isLoading]);

  return { clientName, displayState };
}

/** Assigned client name (or empty state) for the family portal top-right header. */
export default function FamilyAssignedClientHeaderBar({
  compact = false,
  variant = 'badge'
}: FamilyAssignedClientHeaderBarProps) {
  const { t } = useTranslation('layout');
  const user = useAppSelector(currentUser);
  const isFamily = isFamilyPortalRole(user?.role?.slug);
  const { clientName, displayState } = useFamilyAssignedClientDisplay(isFamily);

  if (!isFamily) {
    return null;
  }

  const valueText = (() => {
    switch (displayState) {
      case 'loading':
        return t('family.assignedClientLoading');
      case 'assigned':
        return clientName!;
      case 'notAssigned':
        return t('family.assignedClientNotAssigned');
      case 'loadFailed':
        return t('family.assignedClientLoadFailed');
    }
  })();

  const title = (() => {
    switch (displayState) {
      case 'assigned':
        return t('family.assignedClientTitle', { clientName: clientName! });
      case 'notAssigned':
        return t('family.assignedClientNotAssignedHint');
      case 'loadFailed':
        return t('family.assignedClientLoadFailedHint');
      default:
        return t('family.assignedClientLoading');
    }
  })();

  const isEmptyState = displayState !== 'assigned';

  if (variant === 'profileLine') {
    return (
      <span
        className={clsx(
          'block max-w-[180px] truncate text-[12px] leading-3',
          isEmptyState
            ? 'font-normal italic text-Graydark dark:text-[#ffffff]/80'
            : 'font-medium text-Graydark dark:text-[#ffffff]'
        )}
        title={title}
      >
        {t('family.client')}: {valueText}
      </span>
    );
  }

  return (
    <div
      className={clsx(
        'flex min-w-0 max-w-full items-center gap-1.5 rounded-lg border text-foreground',
        isEmptyState
          ? 'border-border bg-muted/50'
          : 'border-primary/25 bg-primary/5',
        compact ? 'shrink-0 px-2.5 py-1 text-xs' : 'px-3 py-1.5 text-sm'
      )}
      title={title}
    >
      <span
        className={clsx(
          'shrink-0 font-medium uppercase tracking-wide text-muted-foreground',
          compact ? 'text-[10px]' : 'text-xs'
        )}
      >
        {t('family.client')}:
      </span>
      <span
        className={clsx(
          'truncate',
          isEmptyState
            ? 'font-normal italic text-muted-foreground'
            : 'font-semibold text-foreground',
          compact
            ? 'max-w-[140px] sm:max-w-[200px]'
            : 'max-w-[180px] xl:max-w-[240px]'
        )}
      >
        {valueText}
      </span>
    </div>
  );
}
