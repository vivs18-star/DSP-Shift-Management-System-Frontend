import { useEffect, useState } from 'react';

import { fetchPatientProfileImageBlob } from '@api/patient';
import { dspDashboardTokens } from '@features/Caregiver/Dashboard/utils/dashboardTokens';
import Icon, { type IconNameType } from '@lib/Common/Icon';
import clsx from 'clsx';
import { useTranslation } from 'react-i18next';

import { getClientInitials } from '../myShiftHubUtils';

import type { MyShiftClientSummary } from '../myShiftHubTypes';

/** Shared card shell used across MyShift and Main (DSP dashboard-style container). */
export function DashboardCard({
  children,
  className,
  id
}: {
  children: React.ReactNode;
  className?: string;
  id?: string;
}) {
  return (
    <section
      id={id}
      className={clsx(
        dspDashboardTokens.cardRadius,
        'rounded-lg border border-mediumDarkBorder rounded-[12px] p-[20px] bg-white dark:bg-base400 dark:border-base200',
        className
      )}
    >
      {children}
    </section>
  );
}

export function ClientAvatar({
  client,
  size = 'md',
  className
}: {
  client: MyShiftClientSummary;
  size?: 'sm' | 'md' | 'lg' | 'profile';
  className?: string;
}) {
  const { t } = useTranslation('dsp');
  const [imageUrl, setImageUrl] = useState<string | null>(null);

  useEffect(() => {
    if (!client.profileImageFileId || !navigator.onLine) {
      setImageUrl(null);
      return;
    }

    let cancelled = false;
    let objectUrl: string | null = null;

    void fetchPatientProfileImageBlob(client.clientId)
      .then(({ blob }) => {
        if (cancelled) return;
        objectUrl = URL.createObjectURL(blob);
        setImageUrl(objectUrl);
      })
      .catch(() => {
        if (!cancelled) setImageUrl(null);
      });

    return () => {
      cancelled = true;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [client.clientId, client.profileImageFileId]);

  return (
    <div
      className={clsx(
        'flex shrink-0 items-center justify-center overflow-hidden rounded-full bg-dsp-brand text-center font-semibold text-white',
        size === 'sm' && 'h-[50px] w-[50px] text-sm',
        size === 'profile' && 'h-16 w-16 text-base md:h-[72px] md:w-[72px]',
        size === 'md' && 'h-[72px] w-[72px] text-lg md:h-[84px] md:w-[84px]',
        size === 'lg' && 'h-[90px] w-[90px] text-xl md:h-[100px] md:w-[100px]',
        className
      )}
    >
      {imageUrl ? (
        <img
          src={imageUrl}
          alt={t('myShift.clientProfileAlt')}
          className="h-full w-full object-cover"
        />
      ) : (
        getClientInitials(client)
      )}
    </div>
  );
}

export function ClientInfoTile({
  icon,
  lines,
  className,
  muted = false
}: {
  icon: IconNameType;
  lines: string[];
  className?: string;
  muted?: boolean;
}) {
  return (
    <div
      className={clsx(
        'rounded-lg border border-mediumDarkBorder rounded-[12px] p-[14px] bg-white px-3 py-4.5 flex items-start gap-2 lg:items-center lg:gap-3 dark:bg-transparent dark:border-base200',
        className
      )}
    >
      <Icon
        name={icon}
        strokeWidth="1"
        className="icon-wrapper size-6 shrink-0 stroke-grey500 lg:size-7 lg:stroke-dsp-brand dark:stroke-[#ffffff] dark:lg:stroke-[#ffffff]"
      />
      <div
        className={clsx(
          'min-w-0 flex-1 text-[12px] leading-normal relative top-[1px]',
          muted
            ? 'text-grey400 dark:text-[#ffffff] dark:opacity-80'
            : 'text-grey500 dark:text-[#ffffff]'
        )}
      >
        {lines.map((line, index) => (
          <p key={`${line}-${index}`} className="line-clamp-2 break-words">
            {line}
          </p>
        ))}
      </div>
    </div>
  );
}
